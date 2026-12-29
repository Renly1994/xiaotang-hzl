//! 撕页时只计算折痕和纸张，不再重绘书框、字模与左侧原画。
use crate::canvas::Paper;
use rquickjs::{Class, function::Rest};
use std::f32::consts::PI;

// 每个色道独立插值。历纸和纸背均为不透明的纸色。
#[inline(always)]
fn blend(a:u32,b:u32,k:u32)->u32{
    let rb=0x00ff00ff;
    let g=0x0000ff00;
    let q=256-k;
    0xff000000 | ((((a&rb)*q+(b&rb)*k)>>8)&rb) | ((((a&g)*q+(b&g)*k)>>8)&g)
}
struct Texture<'a> {pixels:&'a [u32],stride:usize,sx:f32,sy:f32}
impl Texture<'_>{
    #[inline(always)]
    fn sample(&self,x:f32,y:f32)->u32{
        let u=x*self.sx;let v=y*self.sy;
        let i=u as usize;let j=v as usize;
        let n=i+j*self.stride;
        let t=((u-i as f32)*256.) as u32;
        let b=&self.pixels;
        let a=blend(b[n],b[n+1],t);
        let d=blend(b[n+self.stride],b[n+self.stride+1],t);
        blend(a,d,((v-j as f32)*256.) as u32)
    }
}
pub fn render(dst:Class<'_,Paper>,still:Class<'_,Paper>,leaf:Class<'_,Paper>,a:Rest<f32>){
    let [x0,y0,w,h,scale_x,scale_y,nx,ny,hinge,radius,pivot,slip,side]=a[..]else{return};
    let (mut target,mut saved,mut image)=(dst.borrow_mut(),still.borrow_mut(),leaf.borrow_mut());
    let Some(base)=saved.surface.peek_pixels()else{return};
    let Some(src)=image.surface.peek_pixels()else{return};
    let Some(frame)=target.surface.canvas().access_top_layer_pixels()else{return};
    let (Some(b),Some(s))=(base.bytes(),src.bytes())else{return};
    if b.len()!=frame.pixels.len()||src.width()<2||src.height()<2{return}
    frame.pixels.copy_from_slice(b);
    let crest=hinge+radius;
    if crest<=0.0{return}
    // Skia 的预乘 BGRA 画布逐行对齐，借用期间不调整画布大小。
    let (_,pixels,_)=unsafe{s.align_to::<u32>()};
    let (_,out,_)=unsafe{frame.pixels.align_to_mut::<u32>()};
    let tex=Texture{pixels,stride:src.row_bytes()/4,
        sx:(src.width() as f32-1.01)/w,sy:(src.height() as f32-1.01)/h};
    let stride=frame.row_bytes/4;
    let dx=side/scale_x;
    let start=if side>0. {-x0}else{w+x0};
    let bottom=(((y0+h+slip*w+4.)*scale_y).ceil() as usize).min(base.height() as usize);
    let shadow=4.+radius*0.92;
    let inv=radius.max(0.001).recip();
    let mut teeth=[0.;224];
    for (i,t) in teeth.iter_mut().enumerate(){
        *t=((i*41+i*i*109)%31) as f32*0.08+if i%4==0{1.9}else{0.};
    }
    let left=if side>0. {((x0-w*1.5)*scale_x) as usize}else{(x0*scale_x) as usize};
    let right=(((x0+w*if side>0. {1.}else{2.5}+2.)*scale_x) as usize).min(base.width() as usize);
    if right<=left{return}
    for (j,row) in out.chunks_exact_mut(stride).take(bottom).enumerate(){
        let y=(j as f32+0.5)/scale_y-y0;
        if y*ny>crest+shadow+1.{continue}
        for (i,ink) in row[left..right].iter_mut().enumerate(){
            let x=start+dx*((i+left) as f32+0.5);
            let distance=nx*x+ny*y-hinge;
            if distance>radius{
                if distance<radius+shadow&&x>=0.&&x<w&&y>=0.&&y<h{
                    let fade=1.-(distance-radius)/shadow;
                    *ink=blend(*ink,0x492807,(109.*fade*fade) as u32);
                }
                continue
            }
            // 由屏幕坐标反求沿圆柱的弧长，一次采样即可得到折回处的纸背。
            let bent=if distance>0.{(distance*inv).min(1.).asin()*radius}else{distance};
            let offset=PI*radius-distance-bent;
            let bx=x+nx*offset;let by=y+ny*offset-slip*(bx-pivot).max(0.);
            if bx>=0.&&bx<w&&by>=0.&&by<h{
                let paper=tex.sample(if side>0.{bx}else{w-bx},by);
                let light=if radius>0.{((radius-distance)*inv).max(0.)}else{2.};
                let wash=if light<0.45{blend(0x966c46,0xfffae8,(light*568.) as u32)}
                    else{blend(0xfffae8,0xefe1c6,((light-0.45)*62.).min(250.) as u32)};
                *ink=blend(paper,wash,(183.+42.*(1.-(light*0.32).min(1.))) as u32);
                if h-by<1.2||w-bx<1.0{*ink=blend(*ink,0x805331,120)}
                continue
            }
            let delta=bent-distance;
            let fx=x+nx*delta;
            if fx<0.||fx>=w{continue}
            let fy=y+ny*delta-slip*(fx-pivot).max(0.);
            let edge=if fx>pivot{teeth[(fx as usize/2)%224]}else{0.};
            if fy<edge||fy>=h{
                if y>=0.&&y<h&&x>=0.&&x<w&&fy<edge&&edge-fy<10.{
                    *ink=blend(*ink,0x584019,((10.-edge+fy)*7.) as u32);
                }
                continue
            }
            let mut pixel=tex.sample(if side>0.{fx}else{w-fx},fy);
            let gap=(bx-w).max(by-h).max(-bx).max(-by);
            if gap<shadow&&distance<=0.{
                let fade=1.-gap/ shadow;
                pixel=blend(pixel,0x40210a,(65.*fade*fade) as u32);
            }
            if distance>0.{pixel=blend(pixel,0x744523,(104.*distance*inv) as u32)}
            if fy-edge<1.&&edge>0.{pixel=blend(pixel,0x835828,115)}
            *ink=pixel;
        }
    }
}
