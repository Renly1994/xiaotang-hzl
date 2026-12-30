// 桌面历纸使用常驻的原生绘图层。照相馆等编辑页按需打开，回到正面即退出。
extern "C" {
bool ink_init(const char*);
char* ink_start(const BYTE*,size_t);
void ink_close();
char* ink_event(const char*,double,double,const char*);
char* ink_data(const char*,const char*);
void ink_free(char*);
bool ink_paint(HDC,void(*)(HDC,const BYTE*,int,int));
// 每次只映射本次绘制所需的压缩画版，解码结束立即归还映射。
static const BYTE* transient=nullptr;
void ink_unmap(){
    if(transient){UnmapViewOfFile(transient);transient=nullptr;}
}
const BYTE* ink_asset(const char* name,size_t* count){
    if(!name||!count)return nullptr;
    const wstring path=L"art/"+wstring(winrt::to_hstring(name));
    for(auto &item:assets){
        if(path!=item.path||wcscmp(item.mime,L"image/webp"))continue;
        auto r=FindResource(nullptr,MAKEINTRESOURCE(item.id),RT_RCDATA);
        if(!r)return nullptr;
        *count=SizeofResource(nullptr,r);
        auto address=static_cast<const BYTE*>(LockResource(LoadResource(nullptr,r)));
        static HANDLE mapping=[](){
            wchar_t file[32768];
            if(!GetModuleFileNameW(nullptr,file,_countof(file)))return HANDLE(nullptr);
            HANDLE input=CreateFileW(file,GENERIC_READ,FILE_SHARE_READ|FILE_SHARE_DELETE,nullptr,OPEN_EXISTING,0,nullptr);
            if(input==INVALID_HANDLE_VALUE)return HANDLE(nullptr);
            auto handle=CreateFileMappingW(input,nullptr,PAGE_READONLY|SEC_IMAGE_NO_EXECUTE,0,0,nullptr);
            CloseHandle(input);return handle;
        }();
        if(mapping&&address){
            transient=static_cast<const BYTE*>(MapViewOfFile(mapping,FILE_MAP_READ,0,0,0));
            if(transient)return transient+(address-reinterpret_cast<const BYTE*>(GetModuleHandleW(nullptr)));
        }
        return address;
    }
    return nullptr;
}
}
void cursor();
void execute(int);
void delayTuck();
void store();
void fit();
void showView(int);
int dip(int n);
RECT edgeRect(RECT,int,int);
constexpr UINT editorMessage=WM_APP+14,returnMessage=WM_APP+15,changeMessage=WM_APP+16;
namespace Desk {
bool running=false,waiting=false,editing=false,hasAlbum=false,paused=false,resizePending=false;
bool guide=false,wasToday=true,failed=false,editorDirty=false,closing=false;
int volume=75,index=-10,month=0,year=0;
bool original=false;
wstring date,edge=L"auto",requested,notice,panel;
constexpr UINT toolMessage=WM_APP+22;
ULONGLONG lastClock=0;
struct Frame{
    std::vector<BYTE> data;
    int w=0,h=0;
    void clear(){std::vector<BYTE>().swap(data);w=h=0;}
} frozen;
enum Timer{FrameTimer=5,ResizeTimer,ReleaseTimer,RestTimer,EditorTimer};
bool resting=false;
ULONGLONG restHour=0;
ULONGLONG timeSlot(){
    FILETIME stamp;GetSystemTimeAsFileTime(&stamp);
    ULARGE_INTEGER utc;utc.LowPart=stamp.dwLowDateTime;utc.HighPart=stamp.dwHighDateTime;
    const auto sec=utc.QuadPart/10000000+8*3600;
    return sec/86400*16+(sec%86400+3600)/7200;
}
wstring take(char* p){
    if(!p)return {};
    wstring result=winrt::to_hstring(p).c_str();
    ink_free(p);return result;
}
wstring files(const char* cmd,const wstring& value=L""){
    return take(ink_data(cmd,winrt::to_string(value).c_str()));
}
constexpr auto loginPath=L"Software\\Microsoft\\Windows\\CurrentVersion\\Run";
bool autostart(bool set=false,bool enabled=false){
    if(GetEnvironmentVariableW(L"WEBVIEW2_USER_DATA_FOLDER",nullptr,0)){
        auto file=userDir/L"login.test";
        if(set){
            if(enabled)std::ofstream(file).put('1');
            else DeleteFile(file.c_str());
        }
        return GetFileAttributes(file.c_str())!=INVALID_FILE_ATTRIBUTES;
    }
    wstring text=L"\""+Update::app.wstring()+L"\" --login";
    if(set){
        if(enabled)RegSetKeyValue(HKEY_CURRENT_USER,loginPath,title,REG_SZ,text.c_str(),DWORD((text.size()+1)*sizeof(wchar_t)));
        else RegDeleteKeyValue(HKEY_CURRENT_USER,loginPath,title);
    }
    wchar_t value[2048]{};DWORD size=sizeof value;
    return RegGetValue(HKEY_CURRENT_USER,loginPath,title,RRF_RT_REG_SZ,nullptr,value,&size)==ERROR_SUCCESS&&text==value;
}
void migrateLogin(){
    if(GetEnvironmentVariableW(L"WEBVIEW2_USER_DATA_FOLDER",nullptr,0))return;
    wchar_t old[2048]{};DWORD size=sizeof old;
    if(RegGetValue(HKEY_CURRENT_USER,loginPath,previousTitle,RRF_RT_REG_SZ,nullptr,old,&size)!=ERROR_SUCCESS)return;
    auto exe=Update::app.parent_path()/L"岁时活历.exe";
    if(L"\""+exe.wstring()+L"\" --login"!=old)return;
    if(autostart(true,true))RegDeleteKeyValue(HKEY_CURRENT_USER,loginPath,previousTitle);
}
void silence(){PlaySoundW(nullptr,nullptr,0);}
void play(const wstring &key){
    if(prefs.muted||volume<=0||key.empty())return;
    int id=key==L"ink"?4:key==L"rub"?5:key==L"fibers"?6:7;
    HRSRC resource=FindResource(nullptr,MAKEINTRESOURCE(id),RT_RCDATA);
    if(!resource)return;
    auto src=static_cast<const BYTE*>(LockResource(LoadResource(nullptr,resource)));
    const auto len=SizeofResource(nullptr,resource);
    if(!src||len<=44)return;
    static std::vector<BYTE> buffer;
    silence();buffer.assign(src,src+len);
    auto samples=reinterpret_cast<short*>(buffer.data()+44);
    const int gain=(id==7?30:id==6?79:90)*volume;
    for(unsigned i=0;i<(len-44)/2;i++)samples[i]=short(samples[i]*gain/10000);
    PlaySoundW(reinterpret_cast<const wchar_t*>(buffer.data()),nullptr,SND_ASYNC|SND_MEMORY|SND_NODEFAULT);
}
void snapshot(HDC,const BYTE* pixels,int w,int h){
    frozen.w=w;frozen.h=h;
    frozen.data.assign(pixels,pixels+size_t(w)*h*4);
}
void release(bool preview){
    KillTimer(service,ReleaseTimer);KillTimer(service,FrameTimer);KillTimer(service,ResizeTimer);
    KillTimer(service,RestTimer);resting=false;
    if(!preview)frozen.clear();
    if(!running)return;
    if(preview&&frozen.data.empty())ink_paint(nullptr,snapshot);
    running=false;resizePending=false;extended=false;panel.clear();
    ink_close();
}
void rest(){
    KillTimer(service,FrameTimer);SetTimer(service,ReleaseTimer,1350,nullptr);
}
void blit(HDC dc,const BYTE *bits,int w,int h){
    RECT r{};GetClientRect(window,&r);
    BITMAPINFO info{};auto &s=info.bmiHeader;
    s.biSize=sizeof s;s.biWidth=w;s.biHeight=-h;s.biPlanes=1;s.biBitCount=32;s.biCompression=BI_RGB;
    int x=prefs.edge==topEdge?0:offset,y=prefs.edge==topEdge?offset:0;
    if(width(r)==w&&height(r)==h)SetDIBitsToDevice(dc,x,y,w,h,0,0,0,h,bits,&info,DIB_RGB_COLORS);
    else{
        SetStretchBltMode(dc,COLORONCOLOR);
        StretchDIBits(dc,x,y,width(r),height(r),0,0,w,h,bits,&info,DIB_RGB_COLORS,SRCCOPY);
    }
}
void tab(HDC dc,RECT r){
    auto mark=marks[prefs.mark];
    if(!mark.w)return;
    auto a=edgeRect(r,dip(mark.w+2),dip(mark.h+1));
    // 图案随纸页一起移入可见区域。
    if(prefs.edge==topEdge)OffsetRect(&a,0,height(r)-dip(8)+offset);
    else OffsetRect(&a,offset-prefs.edge*(width(r)-dip(8)),0);
    if(!RectVisible(dc,&a))return;
    const bool top=prefs.edge==topEdge;
    auto point=[&](int x,int y){
        if(top)return POINT{a.left+dip(x),a.top+dip(y)};
        return POINT{prefs.edge<0?a.left+dip(y):a.right-1-dip(y),a.top+dip(x)};
    };
    auto pen=SelectObject(dc,GetStockObject(DC_PEN));
    auto stroke=[&](COLORREF color,std::initializer_list<POINT> v){
        SetDCPenColor(dc,color);Polyline(dc,v.begin(),int(v.size()));
    };
    SetDCBrushColor(dc,RGB(255,242,210));FillRect(dc,&a,(HBRUSH)GetStockObject(DC_BRUSH));
    if(prefs.mark==0){
        SetDCBrushColor(dc,RGB(42,42,37));
        auto p=point(1,0),q=point(15,2);RECT band{std::min(p.x,q.x),std::min(p.y,q.y),std::max(p.x,q.x),std::max(p.y,q.y)};
        FillRect(dc,&band,(HBRUSH)GetStockObject(DC_BRUSH));
        stroke(RGB(53,43,31),{point(4,1),point(6,3),point(6,4),point(7,5),point(9,5),point(10,4),point(10,3),point(12,1)});
    }else if(prefs.mark==1){
        stroke(RGB(180,46,28),{point(1,0),point(6,2),point(12,3),point(18,1),point(19,0)});
    }else if(prefs.mark==2){
        for(int x=1;x<20;x+=3)stroke(RGB(100,70,47),{point(x,1),point(x+2,1)});
    }else{
        stroke(RGB(30,86,61),{point(0,1),point(16,1)});
        stroke(RGB(186,53,32),{point(16,1),point(24,1)});
    }
    SelectObject(dc,pen);
}
void paint(HDC dc){
    RECT r{};GetClientRect(window,&r);
    if(tucked&&!slideStart){tab(dc,r);return;}
    if(!running||!ink_paint(dc,blit)){
        if(!frozen.data.empty())blit(dc,frozen.data.data(),frozen.w,frozen.h);
        else{SetDCBrushColor(dc,RGB(248,238,212));FillRect(dc,&r,(HBRUSH)GetStockObject(DC_BRUSH));}
    }
    if(tucked)tab(dc,r);
}
void ask(const wstring& requestedPanel){
    requested=requestedPanel;
    if(editing){
        JsonObject m;m.SetNamedValue(L"action",winrt::Windows::Data::Json::JsonValue::CreateStringValue(L"panel"));
        m.SetNamedValue(L"panel",winrt::Windows::Data::Json::JsonValue::CreateStringValue(requestedPanel));
        send(m.Stringify().c_str());return;
    }
    if(!waiting)PostMessage(service,editorMessage,0,0);
}
void error(const wstring& message){
    OutputDebugStringW(message.c_str());
    release(false);failed=true;ask(L"fallback");
}
wstring config(){
    return wstring(L"{\"mode\":")+std::to_wstring(prefs.view)+L",\"motion\":"+flag(prefs.motion)+
        L",\"muted\":"+flag(prefs.muted)+L",\"pin\":"+flag(prefs.pinned)+L",\"guide\":"+flag(guide)+
        L",\"follow\":"+flag(wasToday)+L",\"original\":"+flag(original)+L",\"date\":\""+date+L"\""+(index==-10?L"":L",\"index\":"+std::to_wstring(index))+
        L",\"notice\":"+wstring(winrt::Windows::Data::Json::JsonValue::CreateStringValue(notice).Stringify())+L"}";
}
void call(const char* kind,double x=0,double y=0,const wstring& value=L""){
    if(!running||editing)return;
    auto reply=take(ink_event(kind,x,y,winrt::to_string(value).c_str()));
    JsonObject data{nullptr};
    if(!JsonObject::TryParse(reply,data)||data.HasKey(L"error")){error(reply);return;}
    panel=data.GetNamedString(L"pane",L"").c_str();
    editorDirty=data.GetNamedBoolean(L"changed",false);
    if(data.HasKey(L"request")){
        auto work=new wstring(data.GetNamedObject(L"request").Stringify());
        if(!PostMessageW(service,toolMessage,0,LPARAM(work)))delete work;
    }
    date=data.GetNamedString(L"date",L"").c_str();
    edge=data.GetNamedString(L"edgeChoice",L"auto").c_str();
    volume=int(data.GetNamedNumber(L"volume",75));
    hasAlbum=data.GetNamedBoolean(L"album",false);
    wasToday=data.GetNamedBoolean(L"follow",false);
    original=data.GetNamedBoolean(L"original",false);
    index=int(data.GetNamedNumber(L"index",-10));
    month=int(data.GetNamedNumber(L"selectedMonth",0));year=int(data.GetNamedNumber(L"selectedYear",0));
    bool wasBusy=extended;extended=data.GetNamedBoolean(L"busy",false);
    if(wasBusy&&!extended)delayTuck();
    auto next=data.GetNamedString(L"cursor",L"plain");
    if(pointerName!=next.c_str()){pointerName=next.c_str();if(tracking||pressed)cursor();}
    if(data.GetNamedBoolean(L"dirty",false))InvalidateRect(window,nullptr,FALSE);
    else if(data.GetNamedBoolean(L"scene",false)){
        RECT client{};GetClientRect(window,&client);
        int w=width(client),h=height(client);
        RECT scene=prefs.view==Book?RECT{w*47/1120,h*84/740,w*600/1120,h*619/740}:
            RECT{w*39/480,h*90/720,w*442/480,h*317/720};
        InvalidateRect(window,&scene,FALSE);
    }
    auto sound=data.GetNamedString(L"sound",L"");
    if(!sound.empty())play(sound.c_str());
    int delay=int(data.GetNamedNumber(L"delay",0));
    if(delay&&!waiting&&!tucked&&!hidden&&!covered&&!IsIconic(window)&&!sizing){
        if(!paused||strcmp(kind,"move"))SetTimer(service,FrameTimer,delay,nullptr);
        paused=true;
    }else{KillTimer(service,FrameTimer);paused=false;}
    if(!data.GetNamedBoolean(L"rest",false))KillTimer(service,RestTimer);
    else if(strcmp(kind,"clock"))SetTimer(service,RestTimer,10500,nullptr);
    auto action=data.GetNamedString(L"action",L"");
    if(action.empty())return;
    if(action==L"open")ask(data.GetNamedString(L"panel").c_str());
    if(action==L"menu")PostMessage(service,menuMessage,0,0);
    if(action==L"drag"&&!sizing&&(prefs.view==Book||!prefs.locked)&&GetCapture()==window&&!enlarged){dragging=true;cursor();}
    if(action==L"view")PostMessage(window,viewMessage,prefs.view==Book?Paper:Book,0);
    if(action==L"exit"){closing=true;PostMessage(window,WM_CLOSE,0,0);}
    if(action==L"close")PostMessage(window,WM_CLOSE,0,0);
    if(action==L"minimize")ShowWindow(window,SW_MINIMIZE);
    if(action==L"motion")PostMessage(service,changeMessage,Motion,0);
    if(action==L"sound")PostMessage(service,changeMessage,Sound,0);
    if(action==L"pin")PostMessage(service,changeMessage,Pin,0);
    if(action==L"maximize"&&prefs.view==Book){if(!enlarged)store();enlarged=!enlarged;fit();}
}
void resume(){
    if(editing||waiting||hidden||IsIconic(window)||tucked||failed)return;
    KillTimer(service,ReleaseTimer);
    resting=false;
    RECT r{};GetClientRect(window,&r);
    if(width(r)<2||height(r)<2)return;
    if(!running){
        auto item=FindResource(nullptr,MAKEINTRESOURCE(3),RT_RCDATA);
        auto script=static_cast<const BYTE*>(LockResource(LoadResource(nullptr,item)));
        auto message=take(ink_start(script,SizeofResource(nullptr,item)));
        if(!message.empty()){error(message);return;}
        running=true;resizePending=false;
        call("init",width(r),height(r),config());frozen.clear();guide=false;notice.clear();
    }else{
        if(resizePending){resizePending=false;call("size",width(r),height(r),config());}
        else call("state",0,0,config());
        call("clock");
    }
}
void redraw(){
    if(editing||waiting||!loaded||tucked||IsIconic(window))return;
    resizePending=true;
    if(!sizing)SetTimer(service,ResizeTimer,55,nullptr);
    InvalidateRect(window,nullptr,FALSE);
}
void command(const wstring& key){
    if(!running)resume();
    call("key",0,0,key);
}
void mouse(UINT msg,POINT pt){
    if(!running&&msg==WM_MOUSELEAVE)return;
    if(!running)resume();
    RECT r{};GetClientRect(window,&r);
    if(!width(r)||!height(r))return;
    const char *kind=msg==WM_MOUSEMOVE?"move":msg==WM_MOUSELEAVE?"leave":
        msg==WM_LBUTTONDOWN?"down":msg==WM_LBUTTONDBLCLK?"double":msg==WM_LBUTTONUP?"up":"";
    if(*kind)call(kind,pt.x*(prefs.view==Book?1120.:480.)/width(r),pt.y*(prefs.view==Book?740.:720.)/height(r));
}
}
