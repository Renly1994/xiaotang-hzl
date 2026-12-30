//! 桌面历册与照片目录。写入先落到同目录临时文件，再完整替换。
use base64::{engine::general_purpose::STANDARD,Engine};
use serde_json::Value;
use sha2::{Digest,Sha256};
use std::{collections::HashSet,fs,io::{self,Read,Write},path::{Path,PathBuf},sync::OnceLock};

static ROOT:OnceLock<PathBuf>=OnceLock::new();
const BOOK:&str="岁时册.json";
const PRIOR:&str="岁时册.上次.json";
const PICTURES:&str="相册";
const MAX_FILE:usize=16*1024*1024;

pub fn init(root:&str)->bool {
    let path=Path::new(root);
    if root.is_empty() || !path.is_absolute(){return false}
    if let Some(dir)=ROOT.get(){return dir==path}
    ROOT.set(path.to_owned()).is_ok()
}
pub(crate) fn folder()->&'static Path {ROOT.get().expect("缺少历册目录")}
pub(crate) fn replace(path:&Path,bytes:&[u8])->io::Result<()> {
    let temp=path.with_extension("pending");
    let mut out=fs::File::create(&temp)?;
    out.write_all(bytes)?;
    out.sync_all()?;
    drop(out);
    fs::rename(&temp,path)
}
fn valid_name(name:&str)->bool{
    name.len()==69 && name.ends_with(".webp") && name.as_bytes()[..64].iter().all(u8::is_ascii_hexdigit)
}
fn picture_path(name:&str)->Option<PathBuf>{
    valid_name(name).then(||folder().join(PICTURES).join(name))
}
pub fn photo(key:&str)->Option<Vec<u8>>{
    let path=picture_path(key)?;
    if fs::metadata(&path).ok()?.len()>MAX_FILE as u64{return None}
    fs::read(path).ok()
}
fn put_photo(data:&str)->Option<String>{
    let encoded=data.strip_prefix("data:image/webp;base64,")?;
    if encoded.len()>MAX_FILE*4/3+4{return None}
    let bytes=STANDARD.decode(encoded).ok()?;
    if bytes.len()>MAX_FILE{return None}
    crate::plates::dimensions(&bytes)?;
    keep(&bytes)
}
pub fn keep(bytes:&[u8])->Option<String>{
    if bytes.len()>MAX_FILE{return None}
    let name=format!("{:x}.webp",Sha256::digest(bytes));
    let path=picture_path(&name)?;
    fs::create_dir_all(path.parent()?).ok()?;
    if !path.exists()||fs::read(&path).ok().as_deref()!=Some(bytes){replace(&path,bytes).ok()?;}
    Some(format!("photo/{name}"))
}
fn references<'a>(node:&'a Value,keys:&mut HashSet<&'a str>)->bool {
    match node {
        Value::Array(items)=>items.iter().all(|a|references(a,keys)),
        Value::Object(obj)=>obj.iter().all(|(k,v)|{
            if k!="blob"||v.is_null(){return references(v,keys)}
            let Some(key)=v.as_str().and_then(|s|s.strip_prefix("photo/")) else{return false};
            if !valid_name(key){return false}
            keys.insert(key);
            true
        }),
        _=>true
    }
}
fn parse(data:&str)->Option<Value>{
    if data.len()>8*1024*1024{return None}
    let book:Value=serde_json::from_str(data).ok()?;
    let id=book["active"].as_str()?;
    (book["version"]==4 && book["notes"].is_array() && book["marks"].is_object()
        && book["options"].is_object() && book["albums"][id]["slots"].is_object()).then_some(book)
}
fn read_file(name:&str)->Option<String>{
    let path=folder().join(name);
    if fs::metadata(&path).ok()?.len()>8*1024*1024{return None}
    let data=fs::read_to_string(path).ok()?;
    parse(&data)?;
    Some(data)
}
pub fn read()->String {
    read_file(BOOK).or_else(||read_file(PRIOR)).unwrap_or_default()
}
fn present(name:&str)->bool {folder().join(name).try_exists().unwrap_or(true)}
pub fn record(previous:bool)->String {
    let name=if previous{PRIOR}else{BOOK};
    if !present(name){return String::new()}
    read_file(name).unwrap_or_else(||"!".into())
}
// 仅在两代历册都无法读取时由用户确认重建。保留故障现场及其底片，便于事后找回。
pub fn recover(data:String,reset:bool)->bool {
    if parse(&data).is_none(){return false}
    let Ok(stamp)=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH) else{return false};
    for name in [BOOK,PRIOR]{
        if !present(name)||name==PRIOR&&!reset{continue}
        let path=folder().join(name);
        let target=path.with_extension(format!("留存.{}.json",stamp.as_nanos()));
        if fs::copy(&path,target).is_err(){return false}
    }
    if replace(&folder().join(BOOK),data.as_bytes()).is_err(){return false}
    if reset{let _=replace(&folder().join(PRIOR),data.as_bytes());}
    true
}
pub fn save(data:String)->bool {
    let Some(book)=parse(&data) else{return false};
    let previous=read_file(BOOK);
    if previous.as_ref()==Some(&data){return true}
    let mut keys=HashSet::new();
    if !references(&book,&mut keys){return false}
    // 老照片被外部移走时，保留引用，同时允许继续保存其他日期的圈记。
    if keys.iter().any(|k|!picture_path(k).is_some_and(|p|p.is_file())){
        let Some(old)=previous.as_deref().and_then(parse)else{return false};
        let mut before=HashSet::new();
        if !references(&old,&mut before)||keys.difference(&before).any(|k|!picture_path(k).is_some_and(|p|p.is_file())){return false}
    }
    if let Some(ref old)=previous{
        if replace(&folder().join(PRIOR),old.as_bytes()).is_err(){return false}
    }
    replace(&folder().join(BOOK),data.as_bytes()).is_ok()
}
// 确认编辑器已关闭后才清理两代历册都没有引用的底片。
pub fn compact(){
    if fs::read_dir(folder()).is_ok_and(|mut dir|dir.any(|p|p.is_ok_and(|e|e.file_name().to_string_lossy().contains(".留存.")))){return}
    let Some(book)=read_file(BOOK).and_then(|s|parse(&s))else{return};
    let previous=read_file(PRIOR).and_then(|s|parse(&s));
    if previous.is_none()&&present(PRIOR){return}
    let mut keys=HashSet::new();
    if !references(&book,&mut keys)||previous.as_ref().is_some_and(|v|!references(v,&mut keys)){return}
    let Ok(files)=fs::read_dir(folder().join(PICTURES))else{return};
    for file in files.flatten(){
        let name=file.file_name();
        let Some(name)=name.to_str()else{continue};
        if valid_name(name)&&!keys.contains(name)&&file.file_type().is_ok_and(|t|t.is_file()){
            let _=fs::remove_file(file.path());
        }
    }
}

// 与旧版共用备份格式，保留文件头以便双向导入。
const PREFIX:&[u8]="岁时活历·本机备份\n".as_bytes();
// 按底片编号顺序读写，每次只需装下一张照片。
fn image_list(book:&Value)->Option<Vec<&str>>{
    let mut keys=HashSet::new();
    if !references(book,&mut keys){return None}
    let mut list:Vec<_>=keys.into_iter().collect();list.sort_unstable();Some(list)
}
pub fn output<T>(path:&Path,save:T)->io::Result<()> where T:FnOnce(&mut fs::File)->io::Result<()>{
    let mut name=path.as_os_str().to_os_string();
    name.push(format!(".{}.tmp",std::process::id()));
    let temp=PathBuf::from(name);
    let mut f=fs::OpenOptions::new().write(true).create_new(true).open(&temp)?;
    let result=save(&mut f).and_then(|_|f.sync_all());
    drop(f);
    let result=result.and_then(|_|fs::rename(&temp,path));
    if result.is_err(){let _=fs::remove_file(&temp);}
    result
}
fn write_backup(path:&Path)->bool{
    let text=read();
    let Some(book)=parse(&text)else{return false};
    let Some(keys)=image_list(&book)else{return false};
    output(path,|f|{
        f.write_all(PREFIX)?;
        f.write_all(&(text.len() as u32).to_le_bytes())?;
        f.write_all(&Sha256::digest(text.as_bytes()))?;
        f.write_all(text.as_bytes())?;
        for key in keys{
            let file=photo(key).ok_or(io::ErrorKind::NotFound)?;
            if format!("{:x}.webp",Sha256::digest(&file))!=key{return Err(io::ErrorKind::InvalidData.into())}
            f.write_all(&(file.len() as u32).to_le_bytes())?;
            f.write_all(&file)?;
        }
        Ok(())
    }).is_ok()
}
fn read_chunk(f:&mut fs::File,limit:usize)->Option<usize>{
    let mut count=[0u8;4];f.read_exact(&mut count).ok()?;
    let n=u32::from_le_bytes(count) as usize;
    (n>0&&n<=limit).then_some(n)
}
fn inspect_backup(path:&Path,expected:Option<&[u8;32]>)->Option<String>{
    let mut f=fs::File::open(path).ok()?;
    let mut signature=vec![0;PREFIX.len()];
    f.read_exact(&mut signature).ok()?;
    if signature!=PREFIX{return None}
    let n=read_chunk(&mut f,8*1024*1024)?;
    let mut digest=[0u8;32];f.read_exact(&mut digest).ok()?;
    if expected.is_some_and(|d|*d!=digest){return None}
    let mut text=vec![0;n];f.read_exact(&mut text).ok()?;
    if Sha256::digest(&text)[..]!=digest{return None}
    let data=String::from_utf8(text).ok()?;
    let book=parse(&data)?;
    for key in image_list(&book)?{
        let size=read_chunk(&mut f,MAX_FILE)?;
        let mut bytes=vec![0;size];
        f.read_exact(&mut bytes).ok()?;
        if format!("{:x}.webp",Sha256::digest(&bytes))!=key{return None}
        crate::plates::dimensions(&bytes)?;
        if expected.is_some(){keep(&bytes)?;}
    }
    if f.read(&mut [0]).ok()?!=0{return None}
    Some(data)
}
// 选择文件只读检查。用户确认后重新核对历册和照片的摘要，防止期间替换文件。
static PENDING:std::sync::Mutex<Option<(PathBuf,[u8;32])>>=std::sync::Mutex::new(None);
fn restore(path:&str)->Option<String>{
    let mut pending=PENDING.lock().ok()?;
    if path.is_empty(){
        let (source,hash)=pending.take()?;
        inspect_backup(&source,Some(&hash))?;
        return Some("true".into())
    }
    *pending=None;
    let text=inspect_backup(Path::new(path),None)?;
    *pending=Some((path.into(),Sha256::digest(text.as_bytes()).into()));
    Some(text)
}
pub fn exchange(action:&str,data:&str)->String {
    match action{
        "exists"=>(present(BOOK)||present(PRIOR)).to_string(),
        "read"=>read(),
        "wall"=>crate::wall::info().unwrap_or_else(||"null".into()),
        "backup"=>write_backup(Path::new(data)).to_string(),
        "restore"=>restore(data).unwrap_or_else(||r#"{"error":"备份不完整或格式不符，原历册已保留"}"#.to_string()),
        "applyBackup"=>restore("").unwrap_or_else(||r#"{"error":"备份已变更或无法写入，原历册已保留"}"#.to_string()),
        "image"=>crate::photos::import(Path::new(data)) ,
        "write"=>if save(data.to_owned()){"ok".to_owned()}else{String::new()},
        "photo"=>put_photo(data).unwrap_or_default(),
        "compact"=>{compact();String::new()},
        _=>String::new()
    }
}
