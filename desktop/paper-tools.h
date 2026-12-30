#pragma once
#include <commctrl.h>
#include <memory>

// 文字由系统输入法编辑。对话框与耗时的文件转换都在鼠标手势结束后进行。
namespace PaperTools {
using winrt::Windows::Data::Json::JsonValue;
constexpr UINT resultMessage=WM_APP+23,fieldMessage=WM_APP+24;
std::thread worker;
HWND entry=nullptr;
HFONT font=nullptr;
bool working=false;
std::wstring quote(const wstring& s){return JsonValue::CreateStringValue(s).Stringify().c_str();}
void reply(const wstring& op,const wstring& value,bool cancel=false){
    Desk::call("reply",0,0,L"{\"op\":"+quote(op)+L",\"cancel\":"+flag(cancel)+L",\"value\":"+(value.empty()?L"null":value)+L"}");
}
void finish(bool cancel=false){
    if(!entry)return;
    HWND h=entry;entry=nullptr;
    wstring s(size_t(GetWindowTextLengthW(h))+1,L'\0');
    s.resize(size_t(GetWindowTextW(h,s.data(),int(s.size()))));
    DestroyWindow(h);DeleteObject(font);font=nullptr;
    if(!cancel)s.erase(std::remove(s.begin(),s.end(),L'\r'),s.end());
    reply(L"input",quote(s),cancel);
}
LRESULT CALLBACK editProc(HWND h,UINT msg,WPARAM w,LPARAM l,UINT_PTR,DWORD_PTR multi){
    if(msg==WM_KEYDOWN||msg==WM_CHAR){
        if(w==VK_ESCAPE||w==VK_TAB||(w==VK_RETURN&&(!multi||(GetKeyState(VK_CONTROL)&0x8000)))){
            if(msg==WM_KEYDOWN)PostMessage(service,fieldMessage,w==VK_ESCAPE,LPARAM(h));
            return 0;
        }
        if(msg==WM_KEYDOWN&&w=='A'&&(GetKeyState(VK_CONTROL)&0x8000)){SendMessage(h,EM_SETSEL,0,-1);return 0;}
    }
    if(msg==WM_KILLFOCUS&&entry==h)PostMessage(service,fieldMessage,0,LPARAM(h));
    if(msg==WM_NCDESTROY)RemoveWindowSubclass(h,editProc,1);
    return DefSubclassProc(h,msg,w,l);
}
void input(const JsonObject &a){
    finish();
    RECT r{};GetClientRect(window,&r);
    int base=prefs.view==Book?1120:480;
    auto px=[&](const wchar_t* key){return MulDiv(int(a.GetNamedNumber(key,0)),width(r),base);};
    bool multi=a.GetNamedBoolean(L"multi",false);
    auto value=a.GetNamedString(L"text",L"");
    int limit=std::clamp(int(a.GetNamedNumber(L"limit",80)),1,150);
    entry=CreateWindowExW(0,L"Edit",value.c_str(),WS_CHILD|WS_VISIBLE|WS_BORDER|WS_TABSTOP|
        (multi?(ES_MULTILINE|ES_AUTOVSCROLL|ES_WANTRETURN):ES_AUTOHSCROLL),
        px(L"x"),px(L"y"),px(L"w"),px(L"h"),window,nullptr,GetModuleHandle(nullptr),nullptr);
    if(!entry){reply(L"input",L"null",true);return;}
    font=CreateFontW(-MulDiv(18,width(r),base),0,0,0,FW_NORMAL,0,0,0,DEFAULT_CHARSET,0,0,CLEARTYPE_QUALITY,0,L"KaiTi");
    SetWindowSubclass(entry,editProc,1,multi);
    SendMessageW(entry,WM_SETFONT,WPARAM(font),TRUE);SendMessageW(entry,EM_SETLIMITTEXT,limit,0);
    SendMessageW(entry,EM_SETMARGINS,EC_LEFTMARGIN|EC_RIGHTMARGIN,MAKELPARAM(6,6));
    SetFocus(entry);SendMessageW(entry,EM_SETSEL,0,-1);
}
bool copyText(const wstring& text){
    const auto len=(text.size()+1)*sizeof(wchar_t);
    auto data=GlobalAlloc(GMEM_MOVEABLE,len);
    if(!data)return false;
    auto raw=GlobalLock(data);
    if(!raw){GlobalFree(data);return false;}
    memcpy(raw,text.c_str(),len);GlobalUnlock(data);
    if(!OpenClipboard(window)){GlobalFree(data);return false;}
    bool ok=EmptyClipboard()&&SetClipboardData(CF_UNICODETEXT,data);
    CloseClipboard();if(!ok)GlobalFree(data);return ok;
}
void wall(const wstring& state){
    reply(L"wall",L"{\"state\":"+quote(state)+L",\"cache\":"+Desk::files("wall")+L"}");
}
void update(){
    if(Desk::panel!=L"about")return;
    const auto v=Update::nextVersion;
    static const auto own=Update::version(Update::app);
    reply(L"update",wstring(L"{\"status\":\"")+Update::labels[Update::status]+L"\",\"version\":\""+
        std::to_wstring(v>>48)+L"."+std::to_wstring((v>>32)&65535)+L"."+std::to_wstring((v>>16)&65535)+
        L"\",\"edition\":\""+std::to_wstring(own>>48)+L"."+std::to_wstring((own>>32)&65535)+L"."+std::to_wstring((own>>16)&65535)+
        L"\",\"auto\":"+flag(Update::automatic)+L"}");
}
// 系统照片缩略图和文件选择器会常驻许多扩展。交给临时窗口，选好文件即退出。
enum Choice {Photo,Restore,Backup,Export};
struct Selection {HWND owner;Choice type;wchar_t name[4096];DWORD error;};
bool choose(Selection& s){
    bool opening=s.type==Photo||s.type==Restore,backup=s.type==Restore||s.type==Backup;
    OPENFILENAMEW dialog{sizeof dialog};
    dialog.hwndOwner=s.owner;
    dialog.lpstrTitle=s.type==Photo?L"选择本机照片":s.type==Restore?L"恢复本机历册":s.type==Backup?L"备份本机历册":L"保存图片";
    dialog.lpstrFile=s.name;dialog.nMaxFile=_countof(s.name);
    dialog.lpstrFilter=backup?L"画中历备份\0*.ssbook\0":opening?L"照片与透明图层\0*.jpg;*.jpeg;*.png;*.webp\0":L"PNG 图片\0*.png\0";
    dialog.lpstrDefExt=backup?L"ssbook":L"png";
    dialog.Flags=OFN_NOCHANGEDIR|OFN_DONTADDTORECENT|OFN_PATHMUSTEXIST|(opening?OFN_FILEMUSTEXIST:OFN_OVERWRITEPROMPT);
    if(opening?GetOpenFileNameW(&dialog):GetSaveFileNameW(&dialog))return true;
    s.error=CommDlgExtendedError();s.name[0]=0;return false;
}
int fileWindow(const wchar_t* arg){
    auto section=(HANDLE)_wcstoui64(arg,nullptr,10);
    auto ptr=static_cast<Selection*>(MapViewOfFile(section,FILE_MAP_WRITE,0,0,sizeof(Selection)));
    if(!ptr||!IsWindow(ptr->owner)||ptr->name[_countof(ptr->name)-1]!=0)return 1;
    choose(*ptr);
    UnmapViewOfFile(ptr);CloseHandle(section);return 0;
}
bool selectFile(Selection& s){
    SECURITY_ATTRIBUTES info{sizeof info,nullptr,TRUE};
    auto map=CreateFileMappingW(INVALID_HANDLE_VALUE,&info,PAGE_READWRITE,0,sizeof(Selection),nullptr);
    if(!map)return false;
    auto ptr=static_cast<Selection*>(MapViewOfFile(map,FILE_MAP_WRITE,0,0,sizeof(Selection)));
    bool done=false;
    if(ptr){
        *ptr=s;
        std::wstring cmd=L"\""+Update::app.wstring()+L"\" --choose="+std::to_wstring(UINT_PTR(map));
        STARTUPINFOW si{sizeof si};PROCESS_INFORMATION pi{};
        if(CreateProcessW(Update::app.c_str(),cmd.data(),nullptr,nullptr,TRUE,0,nullptr,nullptr,&si,&pi)){
            CloseHandle(pi.hThread);
            WaitForSingleObject(pi.hProcess,INFINITE);
            DWORD code=1;GetExitCodeProcess(pi.hProcess,&code);
            CloseHandle(pi.hProcess);
            if(!code){s=*ptr;done=true;}
        }
        UnmapViewOfFile(ptr);
    }
    CloseHandle(map);
    return done;
}
struct Result {wstring op,value;bool picked=false;DWORD error=0;};
void submit(Result* result){
    if(!PostMessageW(service,resultMessage,0,LPARAM(result)))delete result;
}
void file(const JsonObject &a,const wstring& op){
    if(working)return;
    Selection request{window,op==L"image"?Photo:op==L"restore"?Restore:op==L"backup"?Backup:Export};
    auto proposal=a.GetNamedString(L"name",L"");
    wcsncpy_s(request.name,PathFindFileNameW(proposal.c_str()),_TRUNCATE);
    working=true;
    worker=std::thread([op,request]() mutable {
        if(!selectFile(request)){request.error=1;request.name[0]=0;}
        submit(new Result{op,request.name,true,request.error});
    });
}
void complete(Result* ptr){
    std::unique_ptr<Result> result(ptr);
    if(worker.joinable())worker.join();
    working=false;
    const auto& op=result->op;
    if(!result->picked){reply(op,result->value);return;}
    if(!IsWindowEnabled(window))EnableWindow(window,TRUE);
    if(result->error){reply(op,L"{\"error\":\"无法打开文件窗口，请重试\"}");return;}
    const auto& name=result->value;
    if(name.empty()){reply(op,L"null",true);return;}
    if((op==L"export"||op==L"backup")&&_wcsicmp(PathFindExtensionW(name.c_str()),op==L"backup"?L".ssbook":L".png")!=0){
        reply(op,L"{\"error\":\"请保留文件的原始扩展名\"}");return;
    }
    if(op==L"export"){
        Desk::call("prepare");
        if(Desk::files("capture")!=L"true"){reply(op,L"false");return;}
    }
    working=true;
    worker=std::thread([op,file=name](){
        submit(new Result{op,Desk::files(winrt::to_string(op).c_str(),file)});
    });
}
void run(wstring* raw){
    std::unique_ptr<wstring> request(raw);
    auto a=JsonObject::Parse(*request);
    wstring op=a.GetNamedString(L"op").c_str();
    if(op==L"input")input(a);
    if(op==L"applyBackup"&&!working){
        working=true;
        worker=std::thread([](){submit(new Result{L"applyBackup",Desk::files("applyBackup")});});
    }
    if(op==L"compact")Desk::files("compact");
    if(op==L"copy")reply(L"copied",flag(copyText(a.GetNamedString(L"value").c_str())));
    if(op==L"status"||op==L"login")reply(L"status",flag(Desk::autostart(op==L"login",a.GetNamedBoolean(L"value",false))));
    if(op==L"position"){
        prefs.book={};prefs.widget={};prefs.edge=0;prefs.zoom=100;enlarged=false;
        fit();state();store();reply(op,L"true");
    }
    if(op==L"edge"){
        Desk::edge=a.GetNamedString(L"value").c_str();
        if(Desk::edge==L"off")prefs.edge=0;
        else if(prefs.edge)prefs.edge=nearestEdge();
        store();
    }
    if(op==L"update"){update();wall(Thanks::busy?L"pending":L"local");}
    if(op==L"wall")Thanks::refresh(a.GetNamedString(L"version").c_str());
    if(op==L"autoUpdate"){Update::enable(!Update::automatic);update();}
    if(op==L"checkUpdate"){Update::check();update();}
    if(op==L"installUpdate"&&Update::status==Update::ready&&Update::install())PostMessage(window,WM_CLOSE,0,0);
    if(op==L"shop"&&reinterpret_cast<INT_PTR>(ShellExecuteW(window,L"open",L"https://www.16688.com.cn/shop/S431810",nullptr,nullptr,SW_SHOWNORMAL))<=32)
        reply(L"shop",L"false");
    if(op==L"image"||op==L"restore"||op==L"backup"||op==L"export")file(a,op);
}
}
