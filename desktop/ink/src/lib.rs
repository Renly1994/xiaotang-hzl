//! 原生桌面仅执行程序内置的历法和画版脚本。编辑器与日常绘制独立释放。
mod canvas;
mod curl;
mod library;
mod plates;
mod photos;
mod wall;
use rquickjs::{CatchResultExt,Class,Context,Function,Runtime};
use skia_safe as sk;
use std::{cell::RefCell,ffi::{c_char,c_void,CStr,CString},panic::{catch_unwind,AssertUnwindSafe}};

static OUTPUT:std::sync::Mutex<Option<sk::Image>>=std::sync::Mutex::new(None);
struct Desk {
    context: Context,
    runtime: Runtime,
    last_gc: std::time::Instant,
}
thread_local! {
    static DESK:RefCell<Option<Desk>>=const{RefCell::new(None)};
}

fn string<'a>(p:*const c_char)->&'a str{
    if p.is_null(){return ""}
    // 参数来自同一 UI 线程，缓冲区只在这次调用内借用。
    unsafe{CStr::from_ptr(p)}.to_str().unwrap_or("")
}
fn reply(f:impl FnOnce()->std::result::Result<String,String>)->*mut c_char {
    let result=catch_unwind(AssertUnwindSafe(f)).unwrap_or_else(|_|Err("印版加载失败".into()));
    let text=result.unwrap_or_else(|error|serde_json::json!({"error":error}).to_string());
    CString::new(text).unwrap_or_default().into_raw()
}
#[no_mangle]
pub unsafe extern "C" fn ink_free(p:*mut c_char){
    if !p.is_null(){drop(CString::from_raw(p))}
}
#[no_mangle]
pub extern "C" fn ink_init(root:*const c_char)->bool{library::init(string(root))}
#[no_mangle]
pub extern "C" fn ink_data(action:*const c_char,data:*const c_char)->*mut c_char{
    reply(||{
        let (cmd,value)=(string(action),string(data));
        if cmd=="export"{
            let image=OUTPUT.lock().map_err(|e|e.to_string())?.take();
            return Ok(image.is_some_and(|i|photos::png(i,std::path::Path::new(value))).to_string());
        }
        if cmd=="capture"{
            let saved=DESK.with_borrow(|d|d.as_ref().is_some_and(|d|d.context.with(|ctx|{
                let Ok(sheet)=ctx.globals().get::<_,Class<canvas::Paper>>("_output") else{return false};
                let Ok(mut output)=OUTPUT.lock()else{return false};
                *output=Some(sheet.borrow_mut().surface.image_snapshot());
                let _=ctx.globals().remove("_output");
                true
            })));
            return Ok(saved.to_string())
        }
        Ok(library::exchange(cmd,value))
    })
}
#[no_mangle]
pub extern "C" fn ink_start(content:*const u8,len:usize)->*mut c_char{
    reply(||{
        if content.is_null()||len==0{return Err("缺少印版".into())}
        let script=unsafe{std::slice::from_raw_parts(content,len)};
        sk::graphics::set_font_cache_limit(2<<20);
        sk::graphics::set_resource_cache_total_bytes_limit(2<<20);
        let rt=Runtime::new().map_err(|e|e.to_string())?;
        rt.set_max_stack_size(2<<20);
        rt.set_memory_limit(40<<20);
        rt.set_gc_threshold(2<<20);
        let context=Context::full(&rt).map_err(|e|e.to_string())?;
        context.with(|ctx|{
            canvas::install(&ctx)?;
            plates::install(&ctx)?;
            ctx.globals().set("_read",Function::new(ctx.clone(),library::record)?)?;
            ctx.globals().set("_recover",Function::new(ctx.clone(),library::recover)?)?;
            ctx.globals().set("_save",Function::new(ctx.clone(),library::save)?)?;
            ctx.eval::<(),_>(script).catch(&ctx).map_err(|e|rquickjs::Error::new_from_js_message("印版","载入",e.to_string()))
        }).map_err(|e|e.to_string())?;
        DESK.with_borrow_mut(|d|*d=Some(Desk{context,runtime:rt,last_gc:std::time::Instant::now()}));
        Ok(String::new())
    })
}
#[no_mangle]
pub extern "C" fn ink_event(kind:*const c_char,x:f64,y:f64,payload:*const c_char)->*mut c_char{
    reply(||DESK.with_borrow_mut(|desk|{
        let Some(d)=desk.as_mut()else{return Err("印版尚未打开".into())};
        let kind=string(kind);
        let output=d.context.with(|ctx|{
            let f:Function=ctx.globals().get("dispatch").map_err(|e:rquickjs::Error|e.to_string())?;
            f.call::<_,String>((kind,x,y,string(payload))).catch(&ctx).map_err(|e|e.to_string())
        });
        if d.last_gc.elapsed().as_secs()>=4||matches!(kind,"size"|"trim"|"init")||output.as_ref().is_ok_and(|s|s.contains("\"gc\":true")){
            d.runtime.run_gc();
            d.last_gc=std::time::Instant::now();
        }
        output
    }))
}

type Blit=extern "C" fn(*mut c_void,*const u8,i32,i32);
#[no_mangle]
pub extern "C" fn ink_paint(dc:*mut c_void,blit:Blit)->bool {
    catch_unwind(||DESK.with(|cell|{
        let Ok(desk)=cell.try_borrow()else{return false};
        let Some(d)=desk.as_ref()else{return false};
        d.context.with(|ctx|{
            let Ok(sheet)=ctx.globals().get::<_,Class<canvas::Paper>>("_screen") else{return false};
            let mut page=sheet.borrow_mut();
            let Some(pix)=page.surface.peek_pixels() else{return false};
            let Some(bytes)=pix.bytes() else{return false};
            blit(dc,bytes.as_ptr(),pix.width(),pix.height());
            true
        })
    })).unwrap_or(false)
}
#[no_mangle]
pub extern "C" fn ink_close(){
    DESK.with_borrow_mut(|d|*d=None);
    canvas::free_fonts();
}
