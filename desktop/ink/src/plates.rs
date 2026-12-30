//! 印版按需解码。只保留画面上实际使用的画格。
use crate::canvas::{self,Paper};
use rquickjs::{Class,Ctx,Function,Result};
use skia_safe as sk;
use libwebp_sys as wp;
use std::ffi::CString;

extern "C" {
    fn ink_asset(name:*const std::ffi::c_char,size:*mut usize)->*const u8;
    fn ink_unmap();
}

fn asset<T>(name:&str,f:impl FnOnce(&[u8])->Option<T>)->Option<T>{
    if let Some(key)=name.strip_prefix("wall/") {return f(&crate::wall::image(key)?)}
    if let Some(key)=name.strip_prefix("photo/") {
        let bytes=crate::library::photo(key)?;
        return f(&bytes)
    }
    let name=CString::new(name).ok()?;
    let mut len=0;
    // 映射只覆盖读取印版的闭包，解码失败或异常退出时也要释放。
    struct Lease;
    impl Drop for Lease{fn drop(&mut self){unsafe{ink_unmap()}}}
    let ptr=unsafe{ink_asset(name.as_ptr(),&mut len)};
    let _mapping=Lease;
    if ptr.is_null()||len==0{return None}
    f(unsafe{std::slice::from_raw_parts(ptr,len)})
}
pub fn dimensions(bytes:&[u8])->Option<(i32,i32)>{
    let (mut w,mut h)=(0,0);
    // 解码器只读本次传入的切片，并将结果写到栈上的宽、高。
    let valid=unsafe{wp::WebPGetInfo(bytes.as_ptr(),bytes.len(),&mut w,&mut h)};
    (valid!=0&&w>0&&h>0&&w<=4096&&(h<=4096||w==1400&&h<=5598)&&w*h<=10_000_000).then_some((w,h))
}
fn size(name:String)->Vec<i32>{
    asset(&name,dimensions).map(|(w,h)|vec![w,h]).unwrap_or_else(||vec![0,0])
}
fn load(ctx:Ctx<'_>,name:String,w:i32,h:i32)->Result<Option<Class<'_,Paper>>>{
    let page=canvas::sheet(ctx,w,h)?;
    let ok=asset(&name,|bytes|{
        let original=dimensions(bytes)?;
        decode(bytes,&mut page.borrow_mut().surface,w,h,original!=(w,h))
    });
    Ok(ok.map(|_|page))
}
pub fn decode(bytes:&[u8],surface:&mut sk::Surface,w:i32,h:i32,scaling:bool)->Option<()>{
    let mut config=wp::WebPDecoderConfig::new().ok()?;
    decode_to(bytes,surface,w,h,scaling,&mut config)
}
fn decode_to(bytes:&[u8],surface:&mut sk::Surface,w:i32,h:i32,scaling:bool,config:&mut wp::WebPDecoderConfig)->Option<()>{
        config.options.use_threads=1;
        config.options.use_scaling=i32::from(scaling);
        config.options.scaled_width=w;
        config.options.scaled_height=h;
        let pix=surface.canvas().access_top_layer_pixels()?;
        // 直接将预乘透明度的像素写进画布，避免同时保留原图和缩小图。
        config.output.colorspace=wp::WEBP_CSP_MODE::MODE_bgrA;
        config.output.is_external_memory=1;
        config.output.u.RGBA=wp::WebPRGBABuffer{rgba:pix.pixels.as_mut_ptr(),stride:pix.row_bytes as i32,size:pix.pixels.len()};
        let status=unsafe{wp::WebPDecode(bytes.as_ptr(),bytes.len(),config)};
        unsafe{wp::WebPFreeDecBuffer(&mut config.output)};
        (status==wp::VP8StatusCode::VP8_STATUS_OK).then_some(())
}
// 四格画版在解码器里截取所需的一格，避免先摊开整张图再复制。
fn tile(ctx:Ctx<'_>,name:String,index:i32,w:i32,h:i32)->Result<Option<Class<'_,Paper>>>{
    let page=canvas::sheet(ctx,w,h)?;
    let ok=asset(&name,|bytes|{
        let (width,height)=dimensions(bytes)?;
        let mut config=wp::WebPDecoderConfig::new().ok()?;
        if (0..=3).contains(&index){
            if width<32||height<32{return None}
            config.options.use_cropping=1;
            config.options.crop_left=index%2*(width/2)+3;
            config.options.crop_top=index/2*(height/2)+3;
            config.options.crop_width=width/2-6;
            config.options.crop_height=height/2-6;
        }
        decode_to(bytes,&mut page.borrow_mut().surface,w,h,true,&mut config)
    });
    if ok.is_none(){return Ok(None)}
    tint(page.clone(),-1);Ok(Some(page))
}
fn unit(x:f32)->f32{x.clamp(0.,1.)}
fn ease(x:f32)->f32{let v=unit(x);v*v*(3.-2.*v)}
fn tint(page:Class<'_,Paper>,kind:i32){
    let mut page=page.borrow_mut();
    let Some(pix)=page.surface.canvas().access_top_layer_pixels() else{return};
    let (ochre,jade,blue)=[(-9.,-14.,34.),(4.,0.,0.),(-24.,-5.,16.),(38.,-10.,-21.)][kind.clamp(0,3) as usize];
    let k=620./(pix.pixels.len()/pix.row_bytes) as f32;
    for (y,row) in pix.pixels.chunks_exact_mut(pix.row_bytes).enumerate(){
        let sky=ease(1.-y as f32*k/295.);
        let water=ease((y as f32*k-375.)/239.);
        let wash=1.-0.55*sky-0.72*water;
        let red=163.-118.*sky-119.*water+ochre*wash;
        let green=160.-105.*sky-86.*water+jade*wash;
        let blue=131.-49.*sky-55.*water+blue*wash;
        for pixel in row.chunks_exact_mut(4){
            if pixel[3]==0{continue}
            let alpha=pixel[3] as f32/255.;
            let (r,g,b)=(pixel[2] as f32/alpha,pixel[1] as f32/alpha,pixel[0] as f32/alpha);
            let (r,g,b)=if kind==-1{
                let v=(r+2.*g+b)/1020.;
                let mid=4.*v*(1.-v);
                let ink=unit((r-g-30.)/66.);
                let leaf=mid*(1.-unit((r-b-24.)/47.))*(1.-ink)*unit((v-0.13)*4.6);
                ((43.+212.*v-68.*leaf)*(1.-ink)+(60.+0.70*r)*ink,
                 (25.+221.*v-8.*mid+3.*leaf)*(1.-ink)+(13.+0.62*g)*ink,
                 (15.+196.*v-28.*mid+5.*leaf)*(1.-ink)+(13.+0.46*g)*ink)
            }else if kind>=4{
                let v=(r+2.*g+b)/4.;
                let k=unit((g-r)/18.)*unit((g-b+13.)/14.);
                let (u,v,w)=if kind==4{(v*1.28+25.,v*0.77-6.,v*0.69)}else{(v*0.68,v*0.96,v*1.26+13.)};
                (r+k*(u-r),g+k*(v-g),b+k*(w-b))
            }else{
                let v=unit((g-23.)/210.);
                let ink=unit((r-g-35.)/60.);
                let warm=(r-g)*0.64;
                let leaf=(g-b-19.)*0.4;
                ((10.+red*v+warm)*(1.-ink)+r*0.96*ink,
                 (25.+green*v+leaf)*(1.-ink)+(g*0.82+8.)*ink,
                 (32.+blue*v-warm*0.47-leaf)*(1.-ink)+(b*0.66+18.)*ink)
            };
            pixel[2]=(r.clamp(0.,255.)*alpha).round() as u8;
            pixel[1]=(g.clamp(0.,255.)*alpha).round() as u8;
            pixel[0]=(b.clamp(0.,255.)*alpha).round() as u8;
        }
    }
}
fn green(page:Class<'_,Paper>,x:usize,y:usize)->u8{
    let mut p=page.borrow_mut();
    let Some(pix)=p.surface.peek_pixels() else{return 0};
    if x>=pix.width() as usize||y>=pix.height() as usize{return 0}
    pix.bytes().map(|b|b[y*pix.row_bytes()+x*4+1]).unwrap_or(0)
}
fn grain(page:Class<'_,Paper>,paper:bool){
    let mut page=page.borrow_mut();
    let c=page.surface.canvas();
    let mut seed=13053u32;
    let mut rand=||{
        seed=seed.wrapping_mul(1664525).wrapping_add(1013904223);
        (seed>>8) as f32/16777216.
    };
    let mut ink=sk::Paint::default();ink.set_anti_alias(true);
    for i in 0..if paper{53000}else{10500}{
        let w=if paper{320.}else{300.};
        let (x,y,v)=(rand()*w,rand()*w,rand());
        let (s,h)=if paper{
            ink.set_color(if i%3==1{sk::Color::from_rgb(255,252,235)}else{sk::Color::from_rgb(97,49,13)});
            ink.set_alpha_f(0.014+0.083*v);
            if i%10==0{
                let a=rand()*6.;
                ink.set_stroke_width(0.3);
                c.draw_line((x,y),(x+a.cos()*(2.+v*5.),y+a.sin()*(2.+v*4.)),&ink);
            }
            (0.27+1.15*v,0.35+0.72*v)
        }else{
            ink.set_color(sk::Color::WHITE).set_alpha_f(0.1+0.65*v);
            (0.2+v.powi(4)*1.04,0.23+rand()*0.92)
        };
        c.draw_rect(sk::Rect::from_xywh(x,y,s,h),&ink);
    }
}

pub fn install(ctx:&Ctx<'_>)->Result<()>{
    let g=ctx.globals();
    g.set("_dimensions",Function::new(ctx.clone(),size)?)?;
    g.set("_asset",Function::new(ctx.clone(),load)?)?;
    g.set("_tile",Function::new(ctx.clone(),tile)?)?;
    g.set("_tint",Function::new(ctx.clone(),tint)?)?;
    g.set("_green",Function::new(ctx.clone(),green)?)?;
    g.set("_grain",Function::new(ctx.clone(),grain)?)?;
    Ok(())
}
