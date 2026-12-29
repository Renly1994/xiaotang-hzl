#pragma once
#include <bcrypt.h>
#include <thread>

// 本机发行通道。相邻的更新包内只有可执行文件与独立签名，版本来自签名覆盖的文件资源。
namespace Update {
using std::filesystem::path;
constexpr UINT checked=WM_APP+6;
constexpr UINT interval=6*60*60*1000;
enum State { idle, checking, empty, current, ready, invalid, denied, installed, reverted, failed };
const wchar_t* const labels[]={L"idle",L"checking",L"empty",L"current",L"ready",L"invalid",L"denied",L"installed",L"reverted",L"failed"};
State status=idle;
std::thread worker;
bool automatic=true;
HANDLE started=nullptr;
path app,source,setting;
ULONGLONG nextVersion=0;

path location(){
    wchar_t file[MAX_PATH]{};
    GetModuleFileNameW(nullptr,file,MAX_PATH);
    return file;
}
ULONGLONG version(const path& file){
    DWORD len=GetFileVersionInfoSizeW(file.c_str(),nullptr);
    if(!len||len>1048576)return 0;
    std::vector<BYTE> data(len);
    VS_FIXEDFILEINFO *info=nullptr;
    UINT n=0;
    if(!GetFileVersionInfoW(file.c_str(),0,len,data.data())||
       !VerQueryValueW(data.data(),L"\\",reinterpret_cast<void**>(&info),&n)||n<sizeof *info)return 0;
    return (ULONGLONG(info->dwFileVersionMS)<<32)|info->dwFileVersionLS;
}
void notify(){
    auto v=std::to_wstring(nextVersion>>48)+L"."+std::to_wstring((nextVersion>>32)&65535)+L"."+std::to_wstring((nextVersion>>16)&65535);
    send(wstring(LR"({"action":"update","status":")")+labels[status]+L"\",\"version\":\""+v+L"\",\"auto\":"+flag(automatic)+L"}");
}
void enable(bool enabled){
    std::error_code error;
    if(enabled)std::filesystem::remove(setting,error);
    else if(!std::ofstream(setting).put('0'))error=std::make_error_code(std::errc::permission_denied);
    if(!error)automatic=enabled;
    else status=denied;
    notify();
}
struct File {
    HANDLE h;
    explicit File(const path& file):h(CreateFileW(file.c_str(),GENERIC_READ,FILE_SHARE_READ,nullptr,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,nullptr)){}
    ~File(){if(h!=INVALID_HANDLE_VALUE)CloseHandle(h);}
    File(const File&)=delete;
    File& operator=(const File&)=delete;
};
bool verify(HANDLE file,const path& sig){
    BYTE digest[32],signature[64];
    std::ifstream in(sig,std::ios::binary);
    if(!in.read(reinterpret_cast<char*>(signature),sizeof signature)||in.peek()!=EOF)return false;
    LARGE_INTEGER length;
    if(!GetFileSizeEx(file,&length)||length.QuadPart<=0||length.QuadPart>192*1024*1024)return false;
    BCRYPT_ALG_HANDLE sha=nullptr,ecdsa=nullptr;
    BCRYPT_HASH_HANDLE hash=nullptr;
    BCRYPT_KEY_HANDLE key=nullptr;
    BYTE block[65536];
    DWORD got=0;
    LONGLONG total=0;
    struct {BCRYPT_ECCKEY_BLOB header;BYTE xy[64];} blob{{BCRYPT_ECDSA_PUBLIC_P256_MAGIC,32},{}};
    memcpy(blob.xy,updateKey,sizeof blob.xy);
    bool ok=BCryptOpenAlgorithmProvider(&sha,BCRYPT_SHA256_ALGORITHM,nullptr,0)>=0&&
        BCryptCreateHash(sha,&hash,nullptr,0,nullptr,0,0)>=0;
    while(ok&&ReadFile(file,block,sizeof block,&got,nullptr)&&got){
        ok=BCryptHashData(hash,block,got,0)>=0;total+=got;
    }
    ok=ok&&total==length.QuadPart&&BCryptFinishHash(hash,digest,sizeof digest,0)>=0&&
        BCryptOpenAlgorithmProvider(&ecdsa,BCRYPT_ECDSA_P256_ALGORITHM,nullptr,0)>=0&&
        BCryptImportKeyPair(ecdsa,nullptr,BCRYPT_ECCPUBLIC_BLOB,&key,reinterpret_cast<BYTE*>(&blob),sizeof blob,0)>=0&&
        BCryptVerifySignature(key,nullptr,digest,sizeof digest,signature,sizeof signature,0)>=0;
    if(key)BCryptDestroyKey(key);
    if(hash)BCryptDestroyHash(hash);
    if(sha)BCryptCloseAlgorithmProvider(sha,0);
    if(ecdsa)BCryptCloseAlgorithmProvider(ecdsa,0);
    return ok;
}
State inspect(HANDLE h,ULONGLONG& v){
    if(h==INVALID_HANDLE_VALUE)return GetLastError()==ERROR_ACCESS_DENIED?denied:empty;
    if(!verify(h,path(source).replace_extension(L".sig")))return invalid;
    v=version(source);
    auto before=version(app);
    if(!v||!before)return invalid;
    return v>before?ready:current;
}
void check(){
    if(status==checking)return;
    status=checking;notify();
    if(worker.joinable())worker.join();
    worker=std::thread([target=service]{
        ULONGLONG v=0;
        File candidate(source);
        auto result=inspect(candidate.h,v);
        PostMessageW(target,checked,result,LPARAM(v));
    });
}
// 只传递父进程句柄或启动确认事件，更新程序从父进程取得同目录的固定安装位置。
HANDLE run(const path& file,const wchar_t* action,HANDLE handle=nullptr){
    wstring line=L"\""+file.wstring()+L"\" "+action;
    if(handle)line+=std::to_wstring(reinterpret_cast<uintptr_t>(handle));
    STARTUPINFOW si{};si.cb=sizeof si;
    PROCESS_INFORMATION pi{};
    if(!CreateProcessW(file.c_str(),line.data(),nullptr,nullptr,handle!=nullptr,0,nullptr,file.parent_path().c_str(),&si,&pi))return nullptr;
    CloseHandle(pi.hThread);return pi.hProcess;
}
bool install(){
    // 在执行前重新校验。文件在进程启动以前不允许写入、重命名或删除。
    File candidate(source);
    status=inspect(candidate.h,nextVersion);
    if(status!=ready){notify();return false;}
    SECURITY_ATTRIBUTES inherit{sizeof(SECURITY_ATTRIBUTES),nullptr,TRUE};
    HANDLE confirm=CreateEventW(&inherit,TRUE,FALSE,nullptr),parent=nullptr,child=nullptr;
    if(confirm&&DuplicateHandle(GetCurrentProcess(),GetCurrentProcess(),GetCurrentProcess(),&parent,
                       SYNCHRONIZE|PROCESS_QUERY_LIMITED_INFORMATION,TRUE,0)){
        auto command=L"--apply="+std::to_wstring(reinterpret_cast<uintptr_t>(confirm))+L",";
        child=run(source,command.c_str(),parent);CloseHandle(parent);
    }
    bool accepted=false;
    if(child){
        HANDLE events[]={confirm,child};
        accepted=WaitForMultipleObjects(2,events,FALSE,10000)==WAIT_OBJECT_0;
        CloseHandle(child);
    }
    if(confirm)CloseHandle(confirm);
    if(accepted)return true;
    status=denied;notify();return false;
}

// 进程退出后，系统仍可能短暂持有映像文件。只在安装进程中重试。
bool replace(const wchar_t *to,const wchar_t *from,const wchar_t *backup){
    for(int i=0;i<40;i++){
        if(ReplaceFileW(to,from,backup,0,nullptr,nullptr))return true;
        DWORD error=GetLastError();
        if(error!=ERROR_SHARING_VIOLATION&&error!=ERROR_ACCESS_DENIED&&error!=ERROR_USER_MAPPED_FILE)break;
        Sleep(125);
    }
    return false;
}
// 先在原目录写好并验证候选文件。替换只在原程序正常退出后发生。
int apply(const wchar_t *args){
    unsigned long long a=0,b=0;
    if(swscanf_s(args,L"%llu,%llu",&a,&b)!=2)return 1;
    auto confirm=reinterpret_cast<HANDLE>(a),parent=reinterpret_cast<HANDLE>(b);
    wchar_t name[MAX_PATH],tmp[MAX_PATH],backup[MAX_PATH];DWORD n=MAX_PATH;
    if(!QueryFullProcessImageNameW(parent,0,name,&n))return 1;
    app=name;source=location();
    auto dir=app.parent_path();
    bool legacy=app.filename()==L"岁时活历.exe";
    if(!legacy&&app.filename()!=L"画中历.exe")return 1;
    if(source!=dir/L"更新包"/L"画中历.exe"&&!(legacy&&source==dir/L"更新包"/app.filename()))return 1;
    if(!GetTempFileNameW(dir.c_str(),L"ssl",0,tmp))return 1;
    auto sig=path(source).replace_extension(L".sig");
    bool valid=CopyFileW(source.c_str(),tmp,FALSE);
    if(valid){
        File copy(tmp);
        valid=copy.h!=INVALID_HANDLE_VALUE&&verify(copy.h,sig)&&version(tmp)>version(app);
    }
    if(!valid||!GetTempFileNameW(dir.c_str(),L"ssb",0,backup)){DeleteFileW(tmp);return 1;}
    if(!SetEvent(confirm)||WaitForSingleObject(parent,30000)!=WAIT_OBJECT_0){
        DeleteFileW(tmp);DeleteFileW(backup);return 1;
    }
    CloseHandle(parent);CloseHandle(confirm);
    SECURITY_ATTRIBUTES inherit{sizeof(SECURITY_ATTRIBUTES),nullptr,TRUE};
    HANDLE ack=CreateEventW(&inherit,TRUE,FALSE,nullptr);
    bool done=false;
    if(ack&&replace(app.c_str(),tmp,backup)){
        HANDLE child=run(app,L"--updated=",ack);
        if(child){
            HANDLE events[]={ack,child};
            DWORD result=WaitForMultipleObjects(2,events,FALSE,45000);
            done=result==WAIT_OBJECT_0;
            CloseHandle(child);
            // 运行中的窗口不能被强制回退，保留备份。
            if(result!=WAIT_OBJECT_0+1&&!done){CloseHandle(ack);return 1;}
        }
        if(done)DeleteFileW(backup);
        else if(!replace(app.c_str(),backup,nullptr))return 1;
    }else{
        DeleteFileW(tmp);
        if(GetFileAttributesW(app.c_str())==INVALID_FILE_ATTRIBUTES)MoveFileW(backup,app.c_str());
        else DeleteFileW(backup);
    }
    if(ack)CloseHandle(ack);
    if(!done){if(HANDLE child=run(app,L"--rollback"))CloseHandle(child);}
    return done?0:1;
}
bool startup(const wchar_t *args){
    app=location();source=app.parent_path()/L"更新包"/L"画中历.exe";
    setting=userDir/L"updates.off";
    automatic=GetFileAttributesW(setting.c_str())==INVALID_FILE_ATTRIBUTES;
    if(!wcsncmp(args,L"--updated=",10)){
        started=reinterpret_cast<HANDLE>(_wcstoui64(args+10,nullptr,10));
        status=installed;
    }else if(!wcscmp(args,L"--rollback")){
        status=reverted;enable(false);
    }else if(automatic&&GetFileAttributesW(source.c_str())!=INVALID_FILE_ATTRIBUTES)return install();
    return false;
}
void confirmStart(){
    if(started){SetEvent(started);CloseHandle(started);started=nullptr;}
}
void loadedPage(){
    notify();SetTimer(service,4,interval,nullptr);
}
}
