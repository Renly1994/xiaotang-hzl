//! 仅实现历纸、画版与撕页共用的绘图指令。画布随脚本的最后一个引用释放。
use rquickjs::{class::{JsClass, Trace, Tracer, Writable}, function::Rest, Class, Ctx, Function, JsLifetime, Object, Result, Value};
use skia_safe::{self as sk, Color, Matrix, Paint, Path, Rect, TileMode};
use std::{cell::RefCell,collections::HashMap};

pub struct Paper {
    pub surface: sk::Surface,
    path: Path,
    ink: Paint,
}

type Sheet<'js> = Class<'js, Paper>;
impl<'js> Trace<'js> for Paper {
    fn trace<'a>(&self,_: Tracer<'a,'js>) {}
}
// 画布只保存原生像素与画笔，不持有脚本对象。
unsafe impl<'js> JsLifetime<'js> for Paper {
    type Changed<'to> = Self;
}
impl<'js> JsClass<'js> for Paper {
    const NAME: &'static str = "Paper";
    type Mutable = Writable;
    fn constructor(_: &Ctx<'js>) -> Result<Option<rquickjs::function::Constructor<'js>>> { Ok(None) }
}
pub fn sheet(ctx: Ctx<'_>,w:i32,h:i32) -> Result<Sheet<'_>> {
    if w<1 || h<1 || w>8192 || h>8192 || w*h>17_000_000 {
        return Err(rquickjs::Exception::throw_range(&ctx,"画布尺寸超出限制"));
    }
    let surface=sk::surfaces::raster_n32_premul((w,h)).ok_or_else(||rquickjs::Exception::throw_message(&ctx,"无法分配画布"))?;
    Class::instance(ctx,Paper{surface,path:Path::new(),ink:Paint::default()})
}

fn matrix(a:&[f32])->Matrix {
    Matrix::new_all(a[0],a[2],a[4],a[1],a[3],a[5],0.,0.,1.)
}
fn rect(a:&[f32])->Rect { Rect::from_xywh(a[0],a[1],a[2],a[3]) }
fn command(p:Sheet<'_>,n:i32,a:Rest<f32>) {
    let mut b=p.borrow_mut();
    let Paper{surface,path,ink}=&mut *b;
    let c=surface.canvas();
    match n {
        0=>{c.save();}
        1=>{c.restore();}
        2=>{c.translate((a[0],a[1]));}
        3=>{c.scale((a[0],a[1]));}
        4=>{c.rotate(a[0].to_degrees(),None);}
        5=>{c.concat(&matrix(&a));}
        6=>{c.reset_matrix();if !a.is_empty(){c.concat(&matrix(&a));}}
        7=>{path.rewind();}
        8=>{path.move_to((a[0],a[1]));}
        9=>{path.line_to((a[0],a[1]));}
        10=>{path.quad_to((a[0],a[1]),(a[2],a[3]));}
        11=>{path.cubic_to((a[0],a[1]),(a[2],a[3]),(a[4],a[5]));}
        12=>{path.close();}
        13=>{path.add_rect(rect(&a),None);}
        14=>{path.add_round_rect(rect(&a),(a[4],a[4]),None);}
        15=>{
            let oval=Rect::from_xywh(a[0]-a[2],a[1]-a[3],a[2]*2.,a[3]*2.);
            let start=a[5].to_degrees();
            let sweep=(a[6]-a[5]).to_degrees();
            if sweep.abs()>359.99 {
                if a[4]==0.0 {path.add_oval(oval,None);}
                else {
                    let mut o=Path::new();o.add_oval(oval,None);
                    let m=Matrix::rotate_deg_pivot(a[4].to_degrees(),(a[0],a[1]));
                    path.add_path_matrix(&o,&m,None);
                }
            }else{
                let mut deg=sweep;
                if a[7]>0. && deg>0. {deg-=360.}
                if a[7]==0. && deg<0. {deg+=360.}
                path.arc_to(oval,start,deg,false);
            }
        }
        16=>{c.clip_path(path,None,true);}
        17=>{c.draw_path(path,ink);}
        18=>{c.draw_rect(rect(&a),ink);}
        19=>{
            let mut clear=Paint::default();clear.set_blend_mode(sk::BlendMode::Clear);
            c.draw_rect(rect(&a),&clear);
        }
        _=>{}
    }
}

fn svg(p:Sheet<'_>,data:String,clip:bool) {
    if let Some(path)=Path::from_svg(data){
        let mut b=p.borrow_mut();
        let Paper{surface,ink,..}=&mut *b;
        if clip {surface.canvas().clip_path(&path,None,true);}
        else {surface.canvas().draw_path(&path,ink);}
    }
}

fn color(hex:&str)->Color {
    let Some(s)=hex.strip_prefix('#') else {
        if let Some(s)=hex.strip_prefix("rgba("){
            let mut it=s.trim_end_matches(')').split(',').map(|v|v.trim().parse::<f32>().unwrap_or(0.));
            let (r,g,b)=(it.next().unwrap_or(0.),it.next().unwrap_or(0.),it.next().unwrap_or(0.));
            return Color::from_argb((255.*it.next().unwrap_or(1.)) as u8,r as u8,g as u8,b as u8);
        }
        return match hex {"white"=>Color::WHITE,"transparent"=>Color::TRANSPARENT,_=>Color::BLACK};
    };
    let v=u32::from_str_radix(s,16).unwrap_or(0);
    let argb=match s.len(){
        3=>0xff000000|((v&0xf00)<<8|(v&0xf0)<<4|v&15)*17,
        4=>(((v&15)<<24)|((v&0xf000)<<4)|v&0xf00|(v&0xf0)>>4)*17,
        8=>v.rotate_right(8),
        _=>0xff000000|v
    };
    Color::from(argb)
}

fn shader(o:&Object<'_>)->Result<Option<sk::Shader>> {
    if o.contains_key("tile")?{
        let tile:Sheet=o.get("tile")?;
        let k:f32=o.get("scale")?;
        let img=tile.borrow_mut().surface.image_snapshot();
        return Ok(img.to_shader((TileMode::Repeat,TileMode::Repeat),sk::FilterMode::Linear,Some(&Matrix::scale((k,k)))));
    }
    let s:Vec<f32>=o.get("xy")?;
    let stops:Vec<f32>=o.get("stops")?;
    let cols:Vec<String>=o.get("colors")?;
    let colors:Vec<_>=cols.iter().map(|v|color(v)).collect();
    Ok(if s.len()==4{
        sk::gradient_shader::linear(((s[0],s[1]),(s[2],s[3])),colors.as_slice(),stops.as_slice(),TileMode::Clamp,None,None)
    }else{
        sk::gradient_shader::two_point_conical((s[0],s[1]),s[2],(s[3],s[4]),s[5],colors.as_slice(),stops.as_slice(),TileMode::Clamp,None,None)
    })
}

fn filter(ink:&mut Paint,style:&str) {
    let mut m=sk::ColorMatrix::default();
    for expr in style.split_ascii_whitespace() {
        let Some((name,value))=expr.split_once('(') else {continue};
        let n=value.trim_end_matches([')','%','x','p']).parse::<f32>().unwrap_or(0.);
        if name=="blur" {
            ink.set_image_filter(sk::image_filters::blur((n,n),None,None,None));
            continue;
        }
        let v=n/100.;
        let mut f=sk::ColorMatrix::default();
        match name {
            "saturate"=>{f.set_saturation(v);}
            "grayscale"=>{f.set_saturation(1.-v);}
            "brightness"=>{f.set_scale(v,v,v,None);}
            "contrast"=>{f.set_scale(v,v,v,None);let s=(1.-v)*0.5;f.post_translate(s,s,s,0.);}
            "sepia"=>{
                f=sk::ColorMatrix::new(
                    1.-0.607*v,0.769*v,0.189*v,0.,0.,
                    0.349*v,1.-0.314*v,0.168*v,0.,0.,
                    0.272*v,0.534*v,1.-0.869*v,0.,0.,
                    0.,0.,0.,1.,0.);
            }
            _=>continue
        }
        m.post_concat(&f);
    }
    ink.set_color_filter(sk::color_filters::matrix(&m,None));
}

fn paint(p:Sheet<'_>,style:Value<'_>,composition:String,effect:String,a:Rest<f32>)->Result<()> {
    let (alpha,width,round,join)=(a[0],a[1],a[2]!=0.,a[3]!=0.);
    use sk::BlendMode::*;
    let mut ink=Paint::default();
    ink.set_anti_alias(true);
    if let Some(s)=style.as_string(){
        ink.set_color(color(&s.to_string()?));
    }else if let Some(o)=style.as_object(){
        ink.set_shader(shader(o)?);
    }
    ink.set_alpha_f((alpha*ink.alpha_f()).clamp(0.,1.));
    if width>0.{
        ink.set_stroke(true).set_stroke_width(width);
        if round{ink.set_stroke_cap(sk::paint::Cap::Round);}
        if join{ink.set_stroke_join(sk::paint::Join::Round);}
        if a.get(4)==Some(&1.){ink.set_path_effect(sk::PathEffect::dash(&[6.,4.],0.));}
    }
    ink.set_blend_mode(match composition.as_str(){
        "source-in"=>SrcIn,"source-atop"=>SrcATop,"destination-in"=>DstIn,
        "destination-out"=>DstOut,"destination-over"=>DstOver,"multiply"=>Multiply,
        "screen"=>Screen,"copy"=>Src,_=>SrcOver
    });
    if effect!="none"{filter(&mut ink,&effect);}
    p.borrow_mut().ink=ink;
    Ok(())
}

fn image(target:Sheet<'_>,source:Sheet<'_>,a:Rest<f32>){
    let img=source.borrow_mut().surface.image_snapshot();
    let mut dst=target.borrow_mut();
    let Paper{surface,ink,..}=&mut *dst;
    let src=rect(&a);
    let to=rect(&a[4..]);
    if src.is_empty()||to.is_empty(){return}
    surface.canvas().draw_image_rect_with_sampling_options(&img,Some((&src,sk::canvas::SrcRectConstraint::Fast)),to,sk::FilterMode::Linear,ink);
}

thread_local!{
    static FONTS:RefCell<HashMap<String,sk::Font>>=RefCell::new(HashMap::new());
}
fn font(style:&str)->sk::Font {
    FONTS.with_borrow_mut(|fonts|{
        if let Some(f)=fonts.get(style){return f.clone()}
        let (sizes,names)=style.split_once("px").unwrap_or(("16","SimSun"));
        let mut words=sizes.split_ascii_whitespace();
        let size=words.next_back().and_then(|s|s.parse().ok()).unwrap_or(16.);
        let bold=matches!(words.next(),Some("bold"|"700"|"800"|"900"));
        let mgr=sk::FontMgr::new();
        let face=names.split(',').chain(["KaiTi","SimSun","Microsoft YaHei","Arial"]).find_map(|name|{
            let name=name.trim().trim_matches(['\'','"']);
            let face=if bold{sk::FontStyle::bold()}else{sk::FontStyle::normal()};
            mgr.match_family_style(name,face)
        }).or_else(||mgr.legacy_make_typeface(None,sk::FontStyle::normal())).expect("缺少系统字体");
        let embolden=bold&&!face.is_bold();
        let mut font=sk::Font::new(face,size);
        font.set_subpixel(true).set_embolden(embolden).set_linear_metrics(true);
        font.set_edging(sk::font::Edging::AntiAlias);
        if fonts.len()>120{fonts.clear()}
        fonts.insert(style.to_owned(),font.clone());
        font
    })
}
pub fn free_fonts(){FONTS.with_borrow_mut(|f|f.clear());sk::graphics::purge_all_caches();}
fn measure(style:String,s:String)->Vec<f32>{
    let (w,r)=font(&style).measure_str(&s,None);
    vec![w,-r.left,r.right,-r.top,r.bottom]
}
fn text(p:Sheet<'_>,style:String,s:String,align:String,baseline:String,a:Rest<f32>) {
    let (x,y,max)=(a[0],a[1],a[2]);
    let face=font(&style);
    let (width,_)=face.measure_str(&s,None);
    if width<=0.{return}
    let mut b=p.borrow_mut();
    let Paper{surface,ink,..}=&mut *b;
    let c=surface.canvas();
    let dx=match align.as_str(){"center"=>-width/2.,"right"|"end"=>-width,_=>0.};
    let metrics=face.metrics().1;
    let dy=match baseline.as_str(){"middle"=>-(metrics.ascent+metrics.descent)/2.,"top"=>-metrics.ascent,"bottom"=>-metrics.descent,_=>0.};
    c.save();c.translate((x,y));c.scale(((max/width).min(1.),1.));
    c.draw_str(s,(dx,dy),&face,ink);
    c.restore();
}

pub fn install(ctx:&Ctx<'_>)->Result<()> {
    let global=ctx.globals();
    global.set("_sheet",Function::new(ctx.clone(),sheet)?)?;
    global.set("_command",Function::new(ctx.clone(),command)?)?;
    global.set("_style",Function::new(ctx.clone(),paint)?)?;
    global.set("_svg",Function::new(ctx.clone(),svg)?)?;
    global.set("_measure",Function::new(ctx.clone(),measure)?)?;
    global.set("_text",Function::new(ctx.clone(),text)?)?;
    global.set("_draw",Function::new(ctx.clone(),image)?)?;
    global.set("_curl",Function::new(ctx.clone(),crate::curl::render)?)?;
    Ok(())
}
