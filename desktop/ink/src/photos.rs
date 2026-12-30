//! 仅解码用户在系统对话框中选定的本机文件，底片去除定位和拍摄信息。
use libwebp_sys as wp;
use serde_json::json;
use skia_safe as sk;
use std::{fs,io::Write,path::Path};
const MAX_SIDE:i32=2560;

fn fit(w:i32,h:i32)->(i32,i32){
    let k=(MAX_SIDE as f64/w.max(h) as f64).min(1.);
    (((w as f64*k).round() as i32).max(1),((h as f64*k).round() as i32).max(1))
}
fn decode(bytes:&[u8])->Option<sk::Surface>{
    if bytes.get(0..4)==Some(b"RIFF")&&bytes.get(8..12)==Some(b"WEBP"){
        let (mut w,mut h)=(0,0);
        if unsafe{wp::WebPGetInfo(bytes.as_ptr(),bytes.len(),&mut w,&mut h)}==0{return None}
        if i64::from(w)*i64::from(h)>64_000_000{return None}
        let (w,h)=fit(w,h);
        let mut dst=sk::surfaces::raster_n32_premul((w,h))?;
        crate::plates::decode(bytes,&mut dst,w,h,true)?;
        return Some(dst)
    }
    let mut codec=sk::Codec::from_data(sk::Data::new_copy(bytes))?;
    if !matches!(codec.encoded_format(),sk::EncodedImageFormat::PNG|sk::EncodedImageFormat::JPEG){return None}
    let d=codec.dimensions();
    if d.width<1||d.height<1||d.width.max(d.height)>32768||i64::from(d.width)*i64::from(d.height)>64_000_000{return None}
    let scaled=codec.get_scaled_dimensions((MAX_SIDE as f32/d.width.max(d.height) as f32).min(1.));
    if i64::from(scaled.width)*i64::from(scaled.height)>25_000_000{return None}
    let origin=codec.origin();
    let image=codec.get_image(sk::ImageInfo::new_n32_premul(scaled,None),None).ok()?;
    let (w,h)=fit(d.width,d.height);
    let dims=if origin.swaps_width_height(){(h,w)}else{(w,h)};
    let mut dst=sk::surfaces::raster_n32_premul(dims)?;
    let c=dst.canvas();c.concat(&origin.to_matrix(dims));
    c.draw_image_rect_with_sampling_options(image,None,sk::Rect::from_wh(w as f32,h as f32),sk::FilterMode::Linear,&sk::Paint::default());
    Some(dst)
}
fn encode(surface:&mut sk::Surface)->Option<String>{
    let (w,h)=(surface.width(),surface.height());
    let pix=surface.canvas().access_top_layer_pixels()?;
    let mut mask=vec![0u8;6400];
    for y in 0..80{
        for x in 0..80{
            let row=(2*y+1)*h as usize/160;
            let col=(2*x+1)*w as usize/160;
            mask[80*y+x]=pix.pixels[row*pix.row_bytes+4*col+3];
        }
    }
    if mask.iter().all(|a|*a<32){return None}
    // Skia 内部是预乘透明度，WebP 接收直通颜色。
    for p in pix.pixels.chunks_exact_mut(4){
        let a=u32::from(p[3]);
        if a!=255&&a!=0{for color in &mut p[..3]{*color=((u32::from(*color)*255+a/2)/a).min(255) as u8}}
    }
    let mut output=std::ptr::null_mut();
    let size=unsafe{wp::WebPEncodeBGRA(pix.pixels.as_ptr(),w,h,pix.row_bytes as i32,94.,&mut output)};
    if output.is_null()||size==0{return None}
    let key=crate::library::keep(unsafe{std::slice::from_raw_parts(output,size)});
    unsafe{wp::WebPFree(output.cast())};
    Some(json!({"blob":key?,"w":w,"h":h,"mask":mask}).to_string())
}
pub fn import(path:&Path)->String{
    let message=|s:&str|json!({"error":s}).to_string();
    if !fs::metadata(path).is_ok_and(|v|v.is_file()&&v.len()<=32*1024*1024){
        return message("请使用 32 MB 以内的 JPG、PNG 或 WebP")
    }
    let Some(mut surface)=fs::read(path).ok().and_then(|data|decode(&data))else{
        return message("图片无法解码或尺寸过大，请换用较小的 JPG、PNG 或 WebP")
    };
    encode(&mut surface).unwrap_or_else(||message("照片全透明或无法保存，请检查图片和可用空间"))
}
pub fn png(image:sk::Image,path:&Path)->bool{
    let Some(bytes)=image.encode(None,sk::EncodedImageFormat::PNG,None)else{return false};
    crate::library::output(path,|f|f.write_all(bytes.as_bytes())).is_ok()
}
