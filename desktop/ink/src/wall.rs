//! 只接收公开画版，按人数、尺寸和内容摘要校验。离线时沿用已验过的本机印本。
use crate::{library,plates};
use sha2::{Digest,Sha256};
use std::{ffi::{c_char,CStr},fs};

const CACHE:&str="鸣谢画版.dat";
struct Wall<'a>{count:u32,version:String,recent:&'a [u8],poster:&'a [u8]}
fn inspect(bytes:&[u8])->Option<Wall<'_>>{
    let count=u32::from_le_bytes(bytes.get(..4)?.try_into().ok()?);
    let len=u32::from_le_bytes(bytes.get(4..8)?.try_into().ok()?) as usize;
    if !(6..=440).contains(&count)||len>256000{return None}
    let (recent,poster)=bytes.get(8..)?.split_at_checked(len)?;
    if poster.len()>4194304 || plates::dimensions(recent)?!=(554,84) ||
        plates::dimensions(poster)?!=(1400,478+count.div_ceil(11) as i32*128){return None}
    let mut hash=Sha256::new();hash.update((count as u64).to_le_bytes());hash.update(&bytes[8..]);
    let version=format!("{:x}",hash.finalize())[..24].to_owned();
    Some(Wall{count,version,recent,poster})
}
fn load()->Option<Vec<u8>>{
    let file=library::folder().join(CACHE);
    if fs::metadata(&file).ok()?.len()>4450312{return None}
    fs::read(file).ok()
}
pub fn image(key:&str)->Option<Vec<u8>>{
    let bytes=load()?;
    let w=inspect(&bytes)?;
    let (version,kind)=key.split_once('/')?;
    if version!=w.version{return None}
    match kind{"recent"=>Some(w.recent.to_owned()),"wall"=>Some(w.poster.to_owned()),_=>None}
}
pub fn info()->Option<String>{
    let bytes=load()?;let w=inspect(&bytes)?;
    Some(serde_json::json!({"count":w.count,"version":w.version}).to_string())
}
#[no_mangle]
pub unsafe extern "C" fn ink_wall(data:*const u8,len:usize,expected:*const c_char)->bool{
    std::panic::catch_unwind(||{
        if data.is_null()||expected.is_null()||!(9..=4450312).contains(&len){return false}
        let bytes=std::slice::from_raw_parts(data,len);
        let Some(w)=inspect(bytes)else{return false};
        if CStr::from_ptr(expected).to_bytes()!=w.version.as_bytes(){return false}
        library::replace(&library::folder().join(CACHE),bytes).is_ok()
    }).unwrap_or(false)
}
