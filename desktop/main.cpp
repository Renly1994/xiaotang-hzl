#define UNICODE
#define _UNICODE
#define NOMINMAX
#include <windows.h>
#include <windowsx.h>
#include <shlwapi.h>
#include <shlobj.h>
#include <shellscalingapi.h>
#include <dcomp.h>
#include <dwmapi.h>
#include <mmsystem.h>
#include <wrl.h>
#include <winrt/Windows.Data.Json.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <algorithm>
#include <cstddef>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>
#include "WebView2.h"
#include "art.h"
#include "cursors.h"

using Microsoft::WRL::Callback;
using Microsoft::WRL::ComPtr;
using winrt::Windows::Data::Json::JsonObject;
using std::wstring;
constexpr wchar_t title[] = L"画中历";
constexpr wchar_t previousTitle[] = L"岁时活历";
constexpr wchar_t serviceClass[] = L"SuiShi.Almanac.Control";
constexpr wchar_t url[] = L"https://sui-shi.localhost/";
constexpr UINT saveMessage = WM_APP + 1, trayMessage = WM_APP + 2, recallMessage = WM_APP + 3;
constexpr UINT menuMessage = WM_APP + 4, viewMessage = WM_APP + 5;
enum View { Paper=0, Book=2 };
constexpr int topEdge=2; // 左右沿用 -1 和 1，未贴边为 0。
constexpr struct EdgeMark {const wchar_t *name;int w,h;} marks[]={
    {L"夹口",14,5},{L"圈痕",18,3},{L"撕口",20,3},{L"套印",22,2},{L"全隐",0,0}
};
constexpr int markCount=_countof(marks);
enum Cmd { ToPaper=1, ToBook=3, Sound, Smaller, Bigger, Reset, Pin, Hide, Exit, Frozen, Dock, Motion, Studio, About, Options, Journal, PhotoSwap };
struct Preferences {
    int version=3, view=Paper, zoom=100;
    int pinned=0, locked=0, edge=0, muted=0;
    RECT widget{}, book{};
    int motion=1,mark=0;
} prefs;
std::filesystem::path userDir;
bool importing=false;
HWND window, service, shell;
ComPtr<ICoreWebView2Controller> controller;
ComPtr<ICoreWebView2CompositionController> composition;
ComPtr<ICoreWebView2> web;
ComPtr<IDCompositionDevice> device;
ComPtr<IDCompositionTarget> target;
ComPtr<IDCompositionVisual> visual;
bool loaded=false, enlarged=false, hidden=false, covered=false, extended=false, tracking=false, pressed=false, dragging=false;
bool tucked=false, menuOpen=false;
int hotCorner=0,sizing=0;
int offset=0, slideFrom=0, slideTo=0;
ULONGLONG slideStart=0,hoverStart=0;
wstring pointerName=L"plain";
RECT dragOrigin;
POINT dragStart;
NOTIFYICONDATA tray{};
UINT taskbarReady;
wstring saveName,saveData;
bool saveBackup=false;
int width(RECT r){return r.right-r.left;}
int height(RECT r){return r.bottom-r.top;}
const wchar_t* flag(bool enabled){return enabled ? L"true" : L"false";}
void send(const wstring &data){if(web && loaded) web->PostWebMessageAsJson(data.c_str());}
#include "update.h"
#include "ink.h"
wstring dockFields(){
    return L",\"edge\":"+std::to_wstring(prefs.view==Paper?prefs.edge:0)+L",\"tucked\":"+flag(tucked)+
        L",\"mark\":"+std::to_wstring(prefs.mark);
}
void docking(){send(L"{\"action\":\"docking\""+dockFields()+L"}");}
void state(){
    if(Desk::resting&&!covered){Desk::resume();return;}
    if(Desk::running&&!Desk::editing){Desk::call("state",0,0,Desk::config());return;}
    send(wstring(LR"({"action":"state","mode":)") + std::to_wstring(prefs.view) +
        L",\"pin\":"+flag(prefs.pinned)+L",\"locked\":"+flag(prefs.locked)+dockFields()+
        L",\"muted\":"+flag(prefs.muted)+L",\"motion\":"+flag(prefs.motion)+L",\"embedded\":"+flag(shell)+
        L",\"zoom\":"+std::to_wstring(prefs.zoom)+L"}");
}
// 普通工作窗口完全盖住桌面小组件时停止绘制。托盘和日期更新仍然可用。
void cover(bool value){
    if(value==covered)return;
    covered=value;
    if(!Desk::editing){if(value)Desk::rest();else Desk::resume();}
    send(wstring(LR"({"action":"covered","on":)")+flag(value)+L"}");
}
bool obscured(){
    if(!shell||prefs.pinned||dragging||GetCapture()==window)return false;
    HWND top=GetForegroundWindow();
    if(!top||top==shell||top==window||top==service||!IsWindowVisible(top)||IsIconic(top))return false;
    if(GetWindowLongPtr(top,GWL_EXSTYLE)&(WS_EX_LAYERED|WS_EX_TRANSPARENT))return false;
    if(top==GetShellWindow()||FindWindowEx(top,nullptr,L"SHELLDLL_DefView",nullptr))return false;
    RECT app{},widget{};
    if(!GetWindowRect(top,&app)||!GetWindowRect(window,&widget))return false;
    return app.left<=widget.left&&app.right>=widget.right&&app.top<=widget.top&&app.bottom>=widget.bottom;
}
void store(){
    if(!IsIconic(window)&&!enlarged)
        GetWindowRect(window,prefs.view==Book ? &prefs.book : &prefs.widget);
    std::ofstream(userDir / L"layout-v2.dat",std::ios::binary).write((const char*)&prefs,sizeof prefs);
}
RECT workArea(HMONITOR m){
    MONITORINFO mi{sizeof mi};
    GetMonitorInfo(m,&mi);
    return mi.rcWork;
}
int dpiFor(HMONITOR m){
    UINT x=96,y=96;GetDpiForMonitor(m,MDT_EFFECTIVE_DPI,&x,&y);
    return int(x);
}
int pageH(int w){
    return prefs.view==Paper ? MulDiv(w,720,480) : MulDiv(w,740,1120);
}
int maxW(RECT work){
    int w=std::min(width(work),MulDiv(height(work),1120,pageH(1120)));
    return pageH(w)>height(work)?w-1:w;
}
void moveWindowTo(int x,int y,int w,int h,HWND z=0){
    if(shell){
        POINT pt={x,y};ScreenToClient(shell,&pt);x=pt.x;y=pt.y;
    }
    SetWindowPos(window,z,x,y,w,h,SWP_NOACTIVATE|SWP_NOOWNERZORDER|(z?0:SWP_NOZORDER));
}
void openDock();
void delayTuck();
void fit(){
    openDock();
    const bool book=prefs.view==Book;
    auto r=book?prefs.book:prefs.widget;
    bool saved=width(r)>0;
    auto mon=saved?MonitorFromRect(&r,MONITOR_DEFAULTTONEAREST):MonitorFromPoint({0,0},MONITOR_DEFAULTTOPRIMARY);
    auto work=workArea(mon);
    int dpi=dpiFor(mon),limit=maxW(work);
    int w=book ? (saved ? std::max(width(r),MulDiv(690,dpi,96)) : MulDiv(1120,dpi,96))
               : MulDiv(375,dpi*prefs.zoom,9600);
    w=enlarged?limit:std::min(w,limit);
    int h=pageH(w);
    int x=saved&&!enlarged ? r.left+(width(r)-w)/2 : (book?work.left+(width(work)-w)/2:work.right-w);
    int y=saved&&!enlarged ? r.top+(height(r)-h)/2 : (book?work.top+(height(work)-h)/2:work.top+MulDiv(16,dpi,96));
    x=std::clamp(x,int(work.left),int(work.right)-w);
    y=std::clamp(y,int(work.top),int(work.bottom)-h);
    if(!book&&prefs.edge==topEdge)y=work.top;
    else if(!book&&prefs.edge)x=prefs.edge<0?work.left:work.right-w;
    moveWindowTo(x,y,w,h);
    delayTuck();
}
// 仅把自己的小组件挂在图标所在桌面，不改变桌面窗口及图标的样式。
HWND desktopParent(){
    HWND result=nullptr;
    EnumWindows([](HWND h,LPARAM data)->BOOL{
        if(IsWindowVisible(h)&&FindWindowEx(h,nullptr,L"SHELLDLL_DefView",nullptr)){
            wchar_t name[64]{};GetClassName(h,name,64);
            if(!wcscmp(name,L"Progman")||!wcscmp(name,L"WorkerW")){
                // 旧桌面宿主会把子窗口强制缩回 96 DPI，改用原有的独立底层窗口。
                if(GetAwarenessFromDpiAwarenessContext(GetWindowDpiAwarenessContext(h))==DPI_AWARENESS_UNAWARE)return TRUE;
                *reinterpret_cast<HWND*>(data)=h;return FALSE;
            }
        }
        return TRUE;
    },reinterpret_cast<LPARAM>(&result));
    return result;
}
// 资源管理器刷新时可能把透明的图标层移到小组件前面。只调整本窗口。
void keepAboveIcons(){
    if(!shell||hidden||!GetWindow(window,GW_HWNDPREV))return;
    HWND icons=FindWindowEx(shell,nullptr,L"SHELLDLL_DefView",nullptr);
    for(HWND h=GetWindow(window,GW_HWNDPREV);h;h=GetWindow(h,GW_HWNDPREV)){
        if(h!=icons)continue;
        SetWindowPos(window,HWND_TOP,0,0,0,0,SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE|SWP_NOOWNERZORDER);
        break;
    }
}
// WebView2 会在桌面小窗上方创建透明的合成窗口。仅允许本日历同位置的全透明层穿透鼠标。
void passThroughWebLayer(){
    UINT32 browser=0;
    RECT bounds{};
    if(!web||hidden||FAILED(web->get_BrowserProcessId(&browser))||!browser||!GetWindowRect(window,&bounds))return;
    HWND layer=nullptr;
    while((layer=FindWindowEx(nullptr,layer,L"Chrome_WidgetWin_1",nullptr))){
        DWORD process=0;
        GetWindowThreadProcessId(layer,&process);
        if(process!=browser)continue;
        LONG_PTR style=GetWindowLongPtr(layer,GWL_EXSTYLE);
        constexpr LONG_PTR required=WS_EX_LAYERED|WS_EX_NOACTIVATE;
        if((style&required)!=required||(style&WS_EX_TRANSPARENT))continue;
        RECT rect{};BYTE alpha=255;DWORD flags=0;
        if(GetWindowRect(layer,&rect)&&EqualRect(&rect,&bounds)&&
           GetLayeredWindowAttributes(layer,nullptr,&alpha,&flags)&&(flags&LWA_ALPHA)&&alpha==0)
            SetWindowLongPtr(layer,GWL_EXSTYLE,style|WS_EX_TRANSPARENT);
    }
}
// 图案不随历页缩放。可见区域只留图案，悬停感应区不拦截桌面点击。
int dip(int n){return MulDiv(n,GetDpiForWindow(window),96);}
// 小窗的透明留白不属于纸页，裁切、命中和缩放共用一条纸边。
RECT paperRect(RECT r){
    if(prefs.view==Paper)InflateRect(&r,-MulDiv(width(r),20,480),-MulDiv(height(r),19,720));
    return r;
}
int cornerAt(POINT p){
    if(tucked||extended||menuOpen)return 0;
    RECT r{};GetClientRect(window,&r);r=paperRect(r);
    if(!PtInRect(&r,p))return 0;
    int side=p.x<(r.left+r.right)/2?-1:1;
    int dx=side<0?p.x-r.left:r.right-1-p.x,dy=r.bottom-1-p.y;
    int reach=prefs.view==Paper?std::min(dip(17),width(r)/18):dip(20);
    // 只留底部两个角，右边向纸内挪一步就能继续捏住卷页。
    return dx<reach&&dy<reach&&dx+dy<reach*3/2?side:0;
}
RECT edgeRect(RECT r,int length,int depth){
    int x=r.left+(width(r)-length)/2,y=r.top+(height(r)-length)/2;
    if(prefs.edge==topEdge)return {x,r.top,x+length,r.top+depth};
    x=prefs.edge<0?r.left:r.right-depth;
    return {x,y,x+depth,y+length};
}
void region(){
    if(prefs.view==Book){SetWindowRgn(window,nullptr,TRUE);return;}
    RECT r;GetClientRect(window,&r);
    int w=width(r),h=height(r);
    // 窗口始终贴合纸页。桌面子窗的透明留白在重绘时可能被系统填黑。
    int tab=dip(8);
    bool top=prefs.edge==topEdge;
    int dx=top?0:offset,dy=top?offset:0;
    RECT page=paperRect(r);
    HRGN clip=CreateRectRgnIndirect(&page);
    if(tucked){
        if(std::abs(offset)>=(top?h:w)-tab)SetRectRgn(clip,0,0,0,0);
        auto mark=marks[prefs.mark];
        if(mark.w){
            RECT pull=edgeRect(r,dip(mark.w+2),dip(mark.h+1));
            if(top)OffsetRect(&pull,0,h-tab);
            else OffsetRect(&pull,-prefs.edge*(w-tab),0);
            HRGN icon=CreateRectRgnIndirect(&pull);
            CombineRgn(clip,clip,icon,RGN_OR);
            DeleteObject(icon);
        }
        OffsetRgn(clip,dx,dy);
        HRGN bounds=CreateRectRgn(0,0,w,h);
        CombineRgn(clip,clip,bounds,RGN_AND);
        DeleteObject(bounds);
    }
    if(!SetWindowRgn(window,clip,TRUE))DeleteObject(clip);
}
// 只在窗口内滑动画面，窗口本身保留展开坐标，收起时不会伸入相邻屏幕。
void shiftPage(int distance){
    offset=distance;
    bool top=prefs.edge==topEdge;
    if(visual){
        visual->SetOffsetX(top?0.0f:float(offset));
        visual->SetOffsetY(top?float(offset):0.0f);
        device->Commit();
    }
    InvalidateRect(window,nullptr,FALSE);
    region();
}
void openDock(){
    KillTimer(service,3);
    slideStart=hoverStart=0;
    if(!tucked)return;
    tucked=false;shiftPage(0);docking();if(loaded&&!Desk::editing)Desk::resume();
}
bool canTuck(){
    return loaded&&!Desk::waiting&&!Desk::editing&&Desk::panel.empty()&&prefs.view==Paper&&prefs.edge&&!hidden&&!menuOpen&&!pressed&&!dragging&&!extended;
}
void delayTuck(){
    if(canTuck()&&!tucked)SetTimer(service,3,850,nullptr);
}
void slide(int end){
    hoverStart=0;
    slideFrom=offset;slideTo=end;slideStart=GetTickCount64();
    if(!tucked){tucked=true;docking();}
    SetTimer(service,3,16,nullptr);
}
bool hoveringEdge(){
    RECT r{};POINT p{};
    if(!GetCursorPos(&p)||!GetWindowRect(window,&r))return false;
    auto hot=edgeRect(r,dip(52),dip(16));
    if(!PtInRect(&hot,p)||(GetAsyncKeyState(VK_LBUTTON)&0x8000)||(GetAsyncKeyState(VK_RBUTTON)&0x8000))return false;
    if(prefs.pinned)return true;
    HWND over=WindowFromPoint(p);
    return over==window||over==GetShellWindow()||(shell&&(over==shell||IsChild(shell,over)));
}
void dockTick(){
    if(!canTuck()){openDock();return;}
    if(tucked&&!slideStart){
        if(!hoveringEdge())hoverStart=0;
        else if(!hoverStart)hoverStart=GetTickCount64();
        else if(GetTickCount64()-hoverStart>=170)slide(0);
        return;
    }
    if(!slideStart){
        KillTimer(service,3);
        RECT r{};GetWindowRect(window,&r);
        POINT p{};
        if(GetCursorPos(&p)&&PtInRect(&r,p)){
            if(!tracking)delayTuck();
            return;
        }
        int tab=dip(8);
        slide(prefs.edge==topEdge?tab-height(r):prefs.edge*(width(r)-tab));
        return;
    }
    double t=prefs.motion?std::min(1.0,double(GetTickCount64()-slideStart)/(slideTo?235.0:175.0)):1.0;
    int distance=slideFrom+int((slideTo-slideFrom)*t*t*(3-2*t));
    if(distance!=offset)shiftPage(distance);
    if(t<1)return;
    KillTimer(service,3);slideStart=0;
    if(slideTo==0){openDock();delayTuck();}
    else {SetTimer(service,3,70,nullptr);Desk::rest();}
}
int nearestEdge(bool snapOnly=false){
    if(Desk::edge==L"off")return 0;
    RECT r=prefs.widget;
    if(prefs.view==Paper)GetWindowRect(window,&r);
    if(!width(r))return topEdge;
    auto mon=MonitorFromRect(&r,MONITOR_DEFAULTTONEAREST);
    auto work=workArea(mon);
    int snap=MulDiv(18,dpiFor(mon),96);
    int top=r.top-work.top,left=r.left-work.left,right=work.right-r.right;
    // 两个顶角优先上收。拖到工作区中间松手则解除贴边。
    if(snapOnly&&top>snap&&std::min(left,right)>snap)return 0;
    if(Desk::edge==L"top")return topEdge;
    if(Desk::edge==L"left")return -1;
    if(Desk::edge==L"right")return 1;
    if(top<=snap)return topEdge;
    if(snapOnly&&std::min(left,right)>snap)return 0;
    if(top<=std::min(left,right))return topEdge;
    return left<right?-1:1;
}
void finishDrag(){
    dragging=false;
    if(prefs.view==Paper){
        GetWindowRect(window,&prefs.widget);
        prefs.edge=nearestEdge(true);
        fit();docking();
    }
    store();
}
void toggleDock(){
    if(prefs.view!=Paper)return;
    prefs.edge=prefs.edge?0:nearestEdge();
    fit();docking();store();
}
void resizeCorner(POINT point,bool final){
    ClientToScreen(window,&point);
    auto paper=paperRect(dragOrigin);
    int dx=(point.x-dragStart.x)*sizing;
    int dy=MulDiv(point.y-dragStart.y,width(paper),height(paper));
    // 横拉、竖拉都按原比例伸缩。斜向拖动时取移动较多的方向。
    int delta=(dx<0)!=(dy<0)?dx+dy:(abs(dx)>abs(dy)?dx:dy);
    RECT current{};GetWindowRect(window,&current);
    if(!delta&&EqualRect(&current,&dragOrigin))return;
    auto mon=MonitorFromRect(&dragOrigin,MONITOR_DEFAULTTONEAREST);
    auto work=workArea(mon);
    int dpi=dpiFor(mon),limit=maxW(work),w=width(dragOrigin)+MulDiv(delta,width(dragOrigin),width(paper));
    if(prefs.view==Paper){
        int unit=375*dpi;
        limit=std::min(limit,MulDiv(unit,160,9600));
        w=std::clamp(w,std::min(limit,MulDiv(unit,60,9600)),limit);
        prefs.zoom=std::clamp(MulDiv(w,9600,unit),60,160);
        if(final)w=std::min(limit,MulDiv(unit,prefs.zoom,9600));
    }else w=std::clamp(w,std::min(limit,MulDiv(690,dpi,96)),limit);
    if(width(current)==w)return;
    int h=pageH(w);
    auto next=paperRect({0,0,w,h});
    int x=sizing<0?paper.right-next.right:paper.left-next.left;
    int y=paper.top-next.top;
    if(prefs.view==Paper){
        if(prefs.edge==topEdge)y=work.top;
        else if(prefs.edge)x=prefs.edge<0?work.left:work.right-w;
    }
    enlarged=false;
    moveWindowTo(std::clamp(x,int(work.left),int(work.right)-w),
                 std::clamp(y,int(work.top),int(work.bottom)-h),w,h);
}
void finishResize(){
    sizing=hotCorner=0;pressed=false;
    if(GetCapture()==window)ReleaseCapture();
    Desk::redraw();store();state();delayTuck();
}
// 拖动被系统中断时，先取消页面手势，再在窗口外释放鼠标，避免把松手当成点击。
void cancelPress(){
    if(!pressed)return;
    if(sizing){finishResize();return;}
    pressed=false;
    if(dragging)finishDrag();
    delayTuck();
    send(LR"({"action":"cancel"})");
    if(!composition)Desk::call("cancel");
    else composition->SendMouseInput(COREWEBVIEW2_MOUSE_EVENT_KIND_MOVE,COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_NONE,0,{-1,-1});
    if(composition)composition->SendMouseInput(COREWEBVIEW2_MOUSE_EVENT_KIND_LEFT_BUTTON_UP,COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_NONE,0,{-1,-1});
    if(GetCapture()==window)ReleaseCapture();
}
HICON smallIcon(){
    static auto icon=static_cast<HICON>(LoadImage(GetModuleHandle(nullptr),MAKEINTRESOURCE(1),IMAGE_ICON,
        GetSystemMetrics(SM_CXSMICON),GetSystemMetrics(SM_CYSMICON),LR_SHARED));
    return icon;
}
// 桌面子窗和独立大窗使用不同的窗口句柄。只迁移画面和网页，旧窗的输入消息随旧窗结束。
bool bindWindow(HWND parent,bool book){
    if(window&&parent==shell&&book==(prefs.view==Book))return true;
    DWORD style=parent ? WS_CHILD|WS_CLIPSIBLINGS : WS_POPUP;
    if(book)style|=WS_MINIMIZEBOX|WS_SYSMENU;
    DWORD extra=book?WS_EX_APPWINDOW:WS_EX_TOOLWINDOW;
    // 新版资源管理器的桌面本身没有 GDI 画布，子窗需要独立的重定向表面。
    if(parent)extra|=WS_EX_NOPARENTNOTIFY|WS_EX_LAYERED;
    HWND next=CreateWindowEx(extra,title,title,style|WS_CLIPCHILDREN,0,0,1,1,parent,nullptr,GetModuleHandle(nullptr),nullptr);
    if(!next)return false;
    SendMessage(next,WM_SETICON,ICON_SMALL,reinterpret_cast<LPARAM>(smallIcon()));
    if(parent&&!SetLayeredWindowAttributes(next,0,255,LWA_ALPHA)){DestroyWindow(next);return false;}
    HWND old=window;
    if(old&&!controller)tracking=false;
    if(old&&controller){
        ComPtr<IDCompositionTarget> surface;
        if(FAILED(device->CreateTargetForHwnd(next,TRUE,&surface))){
            DestroyWindow(next);return false;
        }
        if(tracking){
            TRACKMOUSEEVENT end{sizeof end,TME_LEAVE|TME_CANCEL,old,0};
            TrackMouseEvent(&end);tracking=false;
        }
        composition->SendMouseInput(COREWEBVIEW2_MOUSE_EVENT_KIND_LEAVE,COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_NONE,0,{});
        if(GetFocus()==old||IsChild(old,GetFocus()))SetFocus(nullptr);
        controller->put_IsVisible(FALSE);
        if(FAILED(controller->put_ParentWindow(next))||FAILED(target->SetRoot(nullptr))||
           FAILED(surface->SetRoot(visual.Get()))||FAILED(device->Commit())){
            surface->SetRoot(nullptr);target->SetRoot(visual.Get());device->Commit();
            controller->put_ParentWindow(old);controller->put_IsVisible(TRUE);
            DestroyWindow(next);return false;
        }
        target=surface;
    }
    window=next;shell=parent;
    if(old)DestroyWindow(old);
    return true;
}
void showView(int view){
    if(view!=Paper&&view!=Book)return;
    cancelPress();
    openDock();
    if(loaded)store();
    HWND parent=(!prefs.pinned&&view!=Book)?desktopParent():nullptr;
    if(!bindWindow(parent,view==Book)){
        if(!parent||!bindWindow(nullptr,false))return;
    }
    prefs.view=view;enlarged=false;extended=false;dragging=false;hotCorner=0;pointerName=L"plain";
    if(IsIconic(window))ShowWindow(window,SW_RESTORE);
    SetWindowPos(window,shell?HWND_TOP:(prefs.pinned?HWND_TOPMOST:HWND_NOTOPMOST),0,0,0,0,
        SWP_FRAMECHANGED|SWP_NOSIZE|SWP_NOMOVE|SWP_NOACTIVATE|SWP_NOOWNERZORDER);
    fit();region();
    DWORD corner=view==Book?DWMWCP_ROUNDSMALL:DWMWCP_DONOTROUND;
    DwmSetWindowAttribute(window,DWMWA_WINDOW_CORNER_PREFERENCE,&corner,sizeof corner);
    if(loaded){
        hidden=false;cover(false);
        if(controller){controller->NotifyParentWindowPositionChanged();state();controller->put_IsVisible(TRUE);}
        else{Desk::resizePending=true;Desk::resume();}
        ShowWindow(window,view==Book?SW_SHOW:SW_SHOWNOACTIVATE);keepAboveIcons();passThroughWebLayer();
        if(view==Book){SetForegroundWindow(window);if(controller)controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);}
        else if(!shell&&!prefs.pinned)SetWindowPos(window,HWND_BOTTOM,0,0,0,0,SWP_NOMOVE|SWP_NOSIZE|SWP_NOACTIVATE);
        store();
    }
}
void unhide(){
    hidden=false;cover(false);ShowWindow(window,IsIconic(window)?SW_RESTORE:SW_SHOWNOACTIVATE);
    if(controller)controller->put_IsVisible(TRUE);
    else Desk::resume();
    passThroughWebLayer();delayTuck();
    if(prefs.view==Book)SetForegroundWindow(window);
}
void zoom(int n){
    if(prefs.view==Book)return;
    prefs.zoom=std::clamp(n,60,160);
    fit();state();store();
}
void execute(int id){
    switch(id){
    case ToPaper: case ToBook:
        if(Desk::running&&!Desk::panel.empty()){Desk::command(id==ToPaper?L"compact":L"expand");return;}
        showView(id-1);return;
    case Studio:case About:case Journal:case Options:
        if(hidden||IsIconic(window))unhide();
        if(Desk::editing)Desk::ask(id==Studio?L"studio":id==About?L"about":id==Options?L"settings":L"notes");
        else Desk::command(id==Studio?L"studio":id==About?L"about":id==Options?L"settings":L"notes");
        return;
    case PhotoSwap:Desk::command(L"swap");return;
    case Dock:toggleDock();return;
    case Frozen:prefs.locked=!prefs.locked;break;
    case Sound:prefs.muted=!prefs.muted;if(prefs.muted)Desk::silence();break;
    case Motion:prefs.motion=!prefs.motion;break;
    case Smaller:zoom(prefs.zoom-10);return;
    case Bigger:zoom(prefs.zoom+10);return;
    case Reset:zoom(100);return;
    case Pin:
        prefs.pinned=!prefs.pinned;
        showView(prefs.view);return;
    case Hide:
        if(hidden||IsIconic(window))unhide();
        else{openDock();ShowWindow(window,SW_HIDE);hidden=true;if(controller)controller->put_IsVisible(FALSE);else if(Desk::panel.empty())Desk::release(false);else Desk::rest();}
        return;
    case Exit:PostMessage(window,WM_CLOSE,0,0);return;
    default:return;
    }
    state();store();
}
#include "popup.h"
#include "wall.h"
#include "paper-tools.h"

bool saveImage(){
    constexpr std::wstring_view prefix=L"data:image/png;base64,";
    std::vector<BYTE> bytes;
    DWORD length=0;
    if(!saveBackup){
        if(saveData.compare(0,prefix.size(),prefix)!=0)return false;
        bytes.resize(saveData.size());
        length=DWORD(bytes.size());
        if(!CryptStringToBinaryW(saveData.c_str()+prefix.size(),0,CRYPT_STRING_BASE64,bytes.data(),&length,nullptr,nullptr))return false;
    }
    wchar_t file[MAX_PATH]{};
    wcsncpy_s(file,PathFindFileNameW(saveName.c_str()),_TRUNCATE);
    OPENFILENAME dialog{};
    dialog.lStructSize=sizeof dialog;
    dialog.hwndOwner=shell?service:window;
    dialog.lpstrTitle=saveBackup?L"备份本机历册":saveName.find(L"年历")!=wstring::npos?L"保存年历":L"保存日签";dialog.lpstrFile=file;dialog.nMaxFile=MAX_PATH;
    dialog.lpstrFilter=L"PNG 图片\0*.png\0";dialog.lpstrDefExt=L"png";
    if(saveBackup){dialog.lpstrFilter=L"画中历备份\0*.ssbook\0";dialog.lpstrDefExt=L"ssbook";}
    dialog.Flags=OFN_PATHMUSTEXIST|OFN_OVERWRITEPROMPT|OFN_NOCHANGEDIR|OFN_DONTADDTORECENT;
    if(!GetSaveFileName(&dialog))return false;
    if(saveBackup)return Desk::files("backup",file)==L"true";
    std::ofstream out(file,std::ios::binary);
    out.write((const char*)bytes.data(),length);
    out.close();
    if(out)return true;
    MessageBox(window,L"保存失败，请选择可写入的文件夹。",title,MB_ICONWARNING);
    return false;
}
void cursor(){
    if(dragging)SetCursor(almanacCursor(L"hold"));
    else if(tucked)SetCursor(almanacCursor(L"point"));
    else if(sizing||hotCorner)SetCursor(almanacCursor((sizing?sizing:hotCorner)<0?L"resizeLeft":L"resize"));
    else SetCursor(almanacCursor(pointerName));
}
HRESULT receive(ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs *args){
    LPWSTR text=nullptr;
    if(FAILED(args->get_WebMessageAsJson(&text)))return E_FAIL;
    JsonObject data{nullptr};
    bool valid=JsonObject::TryParse(text,data);CoTaskMemFree(text);
    if(!valid)return S_OK;
    auto action=data.GetNamedString(L"action",L"");
    if(importing&&(action==L"pageReady"||action==L"bootError")){
        PostQuitMessage(action==L"pageReady"?0:2);
        return S_OK;
    }
    if(action==L"shop"&&reinterpret_cast<INT_PTR>(ShellExecuteW(window,L"open",L"https://www.16688.com.cn/shop/S431810",nullptr,nullptr,SW_SHOWNORMAL))<=32)
        send(LR"({"action":"shopError"})");
    if(action==L"updateState")Update::notify();
    if(action==L"autoUpdate")Update::enable(data.GetNamedBoolean(L"enabled",false));
    if(action==L"checkUpdate")Update::check();
    if(action==L"installUpdate"&&Update::status==Update::ready&&Update::install())PostMessage(window,WM_CLOSE,0,0);
    if(action==L"bootError"){
        KillTimer(service,Desk::EditorTimer);
        Desk::waiting=false;
        auto info=data.GetNamedString(L"message",L"读取历册失败，请重试");
        if(!Update::started)MessageBox(window,info.c_str(),title,MB_ICONWARNING);
        if(Desk::requested==L"migrate"||Desk::failed)PostMessage(window,WM_CLOSE,0,0);
        else PostMessage(service,returnMessage,0,0);
        return S_OK;
    }
    if(action==L"pageReady"){
        KillTimer(service,Desk::EditorTimer);
        Desk::waiting=false;Desk::editing=true;
        Desk::release(false);
        if(Desk::requested==L"migrate"){
            PostMessage(service,returnMessage,0,0);return S_OK;
        }
        if(!hidden){
            ShowWindow(window,SW_SHOWNOACTIVATE);keepAboveIcons();controller->put_IsVisible(TRUE);
            controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
        }
        state();Update::notify();passThroughWebLayer();SetTimer(service,2,80,nullptr);Update::confirmStart();
    }
    if(action==L"dirty")Desk::editorDirty=data.GetNamedBoolean(L"on",false);
    if(action==L"exitConfirmed"){Desk::closing=true;PostMessage(window,WM_CLOSE,0,0);}
    if(action==L"front"&&Desk::editing&&!Desk::failed){
        Desk::date=data.GetNamedString(L"date",L"").c_str();Desk::wasToday=false;
        Desk::original=data.GetNamedBoolean(L"original",false);
        Desk::index=int(data.GetNamedNumber(L"index",-10));
        Desk::notice=data.GetNamedString(L"notice",L"").c_str();
        PostMessage(service,returnMessage,0,0);
    }
    if(action==L"request"){
        const auto op=data.GetNamedString(L"op",L"");
        wstring result;
        if(op==L"boot"){
            auto initial=Desk::config();initial.pop_back();
            result=initial+L",\"panel\":\""+Desk::requested+L"\",\"autoStart\":"+flag(Desk::autostart())+
                L",\"month\":"+std::to_wstring(Desk::month)+L",\"year\":"+std::to_wstring(Desk::year)+L"}";
        }else if(op==L"read"||op==L"write"||op==L"photo"){
            result=Desk::files(winrt::to_string(op).c_str(),data.GetNamedString(L"value",L"").c_str());
        }else if(op==L"autoStart"){
            result=Desk::autostart(true,data.GetNamedString(L"value",L"")==L"1")?L"1":L"0";
        }else if(op==L"position"){
            prefs.book={};prefs.widget={};prefs.edge=0;prefs.zoom=100;enlarged=false;
            fit();state();store();result=L"ok";
        }else if(op==L"edge"){
            Desk::edge=data.GetNamedString(L"value",L"auto").c_str();
            prefs.edge=Desk::edge==L"off"?0:nearestEdge();store();result=L"ok";
        }
        using winrt::Windows::Data::Json::JsonValue;
        JsonObject response;response.SetNamedValue(L"action",JsonValue::CreateStringValue(L"reply"));
        response.SetNamedValue(L"id",JsonValue::CreateNumberValue(data.GetNamedNumber(L"id",0)));
        response.SetNamedValue(L"value",JsonValue::CreateStringValue(result));send(response.Stringify().c_str());
    }
    if(action==L"view")PostMessage(window,viewMessage,int(data.GetNamedNumber(L"mode",0)),0);
    if(action==L"pin")execute(Pin);
    if(action==L"mute")execute(Sound);
    if(action==L"motion")execute(Motion);
    if(action==L"dock")toggleDock();
    if(action==L"chooseMark")PostMessage(service,menuMessage,1,0);
    if(action==L"cursor"){
        pointerName=data.GetNamedString(L"name",L"plain");
        if(tracking||GetCapture()==window)cursor();
    }
    if(action==L"scale")zoom(prefs.zoom+int(data.GetNamedNumber(L"delta",0)));
    if(action==L"drag" && !sizing && (prefs.view==Book||!prefs.locked) && GetCapture()==window && !enlarged){
        dragging=true;cursor();
    }
    if(action==L"bleed"){
        bool on=data.GetNamedBoolean(L"on",false);
        if(extended!=on){extended=on;if(!extended)delayTuck();}
    }
    if(action==L"maximize"&&prefs.view==Book){
        if(!enlarged)store();enlarged=!enlarged;fit();
    }
    if(action==L"minimize")ShowWindow(window,SW_MINIMIZE);
    if(action==L"close")PostMessage(window,WM_CLOSE,0,0);
    if((action==L"save"||action==L"backup")&&saveData.empty()){
        saveBackup=action==L"backup";
        saveData=data.GetNamedString(L"data",L"");saveName=data.GetNamedString(L"name",L"画中历.png");
        PostMessage(window,saveMessage,0,0);
    }
    return S_OK;
}
void addTray(){
    if(!FindWindow(L"Shell_TrayWnd",nullptr))return;
    tray.cbSize=sizeof tray;tray.uID=1;tray.hWnd=service;
    tray.uFlags=NIF_MESSAGE|NIF_ICON|NIF_TIP;tray.uCallbackMessage=trayMessage;
    tray.hIcon=smallIcon();
    wcscpy_s(tray.szTip,L"画中历 · 桌面手撕日历\n双击展开，右键打开菜单");
    Shell_NotifyIcon(NIM_ADD,&tray);
}
HRESULT startupError(){
    KillTimer(service,Desk::EditorTimer);
    if(!Desk::waiting&&!Desk::editing)return S_OK;
    Desk::waiting=false;
    if(importing){PostQuitMessage(1);return S_OK;}
    if(Desk::failed){
        if(!Update::started)MessageBox(window,L"历页加载失败，请重新打开或使用备份版本。",title,MB_ICONERROR);
        PostMessage(window,WM_CLOSE,0,0);return S_OK;
    }
    if(Desk::requested==L"migrate"){
        if(!Update::started&&MessageBox(window,L"首次接续旧版相册和圈记需要 Microsoft Edge WebView2。暂时无法读取，旧数据已保留。请修复运行时后重新打开。\n\n是否打开微软官方下载页？",title,MB_YESNO|MB_ICONINFORMATION)==IDYES)
            ShellExecute(window,L"open",L"https://developer.microsoft.com/microsoft-edge/webview2/",nullptr,nullptr,SW_SHOWNORMAL);
        PostMessage(window,WM_CLOSE,0,0);
    }else PostMessage(service,returnMessage,0,0);
    return S_OK;
}
HRESULT openPage(ICoreWebView2Environment* env){
    controller->get_CoreWebView2(&web);
    ComPtr<ICoreWebView2Controller2> transparent;
    if(SUCCEEDED(controller.As(&transparent)))transparent->put_DefaultBackgroundColor({0,0,0,0});
    RECT client{};GetClientRect(window,&client);controller->put_Bounds(client);
    ComPtr<ICoreWebView2Settings> settings;web->get_Settings(&settings);
    settings->put_IsStatusBarEnabled(FALSE);settings->put_AreDevToolsEnabled(FALSE);
    settings->put_AreDefaultContextMenusEnabled(FALSE);settings->put_IsZoomControlEnabled(FALSE);
    ComPtr<ICoreWebView2Settings6> extra;
    if(SUCCEEDED(settings.As(&extra))){
        extra->put_AreBrowserAcceleratorKeysEnabled(FALSE);
        extra->put_IsPinchZoomEnabled(FALSE);extra->put_IsSwipeNavigationEnabled(FALSE);
    }
    EventRegistrationToken token{};
    // 插画和音效都内置在程序资源中，只有用到的画版才交给渲染进程。
    web->AddWebResourceRequestedFilter(L"*",COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
    web->add_WebResourceRequested(Callback<ICoreWebView2WebResourceRequestedEventHandler>(
        [e=ComPtr<ICoreWebView2Environment>(env)](auto*,ICoreWebView2WebResourceRequestedEventArgs* a){
            ComPtr<ICoreWebView2WebResourceRequest> request;a->get_Request(&request);
            LPWSTR uri=nullptr;request->get_Uri(&uri);
            constexpr wchar_t wall[]=L"https://renly1994.github.io/xiaotang-daozai/supporters/v1/";
            if(uri&&wcsncmp(uri,wall,_countof(wall)-1)==0){
                CoTaskMemFree(uri);return S_OK;
            }
            int id=0;const wchar_t* mime=L"text/html; charset=utf-8";
            std::vector<BYTE> photo;
            if(uri&&!wcscmp(uri,url))id=2;
            else if(uri&&wcsncmp(uri,url,wcslen(url))==0){
                std::wstring_view path(uri+wcslen(url));
                if(path.size()==75&&path.substr(0,6)==L"photo/"&&path.substr(70)==L".webp"&&
                    path.substr(6,64).find_first_not_of(L"0123456789abcdef")==std::wstring_view::npos){
                    std::ifstream in(userDir/L"相册"/wstring(path.substr(6)),std::ios::binary|std::ios::ate);
                    if(in&&in.tellg()>0&&in.tellg()<=16*1024*1024){
                        photo.resize(size_t(in.tellg()));in.seekg(0);
                        if(!in.read((char*)photo.data(),photo.size()))photo.clear();
                        mime=L"image/webp";
                    }
                }
                for(const auto &asset:assets)if(!wcscmp(uri+wcslen(url),asset.path)){
                    id=asset.id;mime=asset.mime;break;
                }
            }
            CoTaskMemFree(uri);
            ComPtr<ICoreWebView2WebResourceResponse> response;
            if(id||!photo.empty()){
                HRSRC resource=id?FindResource(nullptr,MAKEINTRESOURCE(id),RT_RCDATA):nullptr;
                auto bytes=id?LockResource(LoadResource(nullptr,resource)):photo.data();
                ComPtr<IStream> stream;
                stream.Attach(SHCreateMemStream((const BYTE*)bytes,id?SizeofResource(nullptr,resource):UINT(photo.size())));
                auto headers=wstring(L"Content-Type: ")+mime+L"\r\nCache-Control: no-store\r\nAccess-Control-Allow-Origin: https://sui-shi.localhost";
                e->CreateWebResourceResponse(stream.Get(),200,L"OK",headers.c_str(),&response);
            }else e->CreateWebResourceResponse(nullptr,404,L"Not Found",L"",&response);
            return a->put_Response(response.Get());
        }).Get(),&token);
    web->add_NavigationStarting(Callback<ICoreWebView2NavigationStartingEventHandler>(
        [](auto*,ICoreWebView2NavigationStartingEventArgs* args){
            LPWSTR uri=nullptr;args->get_Uri(&uri);
            args->put_Cancel(!uri||wcscmp(uri,url)!=0);CoTaskMemFree(uri);return S_OK;
        }).Get(),&token);
    web->add_NewWindowRequested(Callback<ICoreWebView2NewWindowRequestedEventHandler>(
        [](auto*,ICoreWebView2NewWindowRequestedEventArgs* a){return a->put_Handled(TRUE);}).Get(),&token);
    web->add_WebMessageReceived(Callback<ICoreWebView2WebMessageReceivedEventHandler>(receive).Get(),&token);
    web->add_NavigationCompleted(Callback<ICoreWebView2NavigationCompletedEventHandler>(
        [](auto*,ICoreWebView2NavigationCompletedEventArgs* a){
            BOOL ok=FALSE;a->get_IsSuccess(&ok);
            if(!ok)return startupError();
            state();Update::notify();
            return S_OK;
        }).Get(),&token);
    return web->Navigate(url);
}
HRESULT startView(ICoreWebView2Environment* env){
    ComPtr<ICoreWebView2Environment3> e;
    if(FAILED(env->QueryInterface(IID_PPV_ARGS(&e))))return E_NOINTERFACE;
    if(FAILED(DCompositionCreateDevice(nullptr,IID_PPV_ARGS(&device)))||
       FAILED(device->CreateTargetForHwnd(window,TRUE,&target))||
       FAILED(device->CreateVisual(&visual))||FAILED(target->SetRoot(visual.Get())))return E_FAIL;
    return e->CreateCoreWebView2CompositionController(window,
        Callback<ICoreWebView2CreateCoreWebView2CompositionControllerCompletedHandler>(
            [environment=ComPtr<ICoreWebView2Environment>(env)](HRESULT hr,ICoreWebView2CompositionController* host){
                if(!Desk::waiting)return S_OK;
                if(FAILED(hr)||!host)return startupError();
                composition=host;
                if(FAILED(host->QueryInterface(IID_PPV_ARGS(&controller)))||
                  FAILED(host->put_RootVisualTarget(visual.Get()))||FAILED(device->Commit()))return startupError();
                EventRegistrationToken token{};
                host->add_CursorChanged(Callback<ICoreWebView2CursorChangedEventHandler>([](auto*,IUnknown*){
                    if(tracking&&!dragging)cursor();return S_OK;
                }).Get(),&token);
                controller->put_IsVisible(FALSE);
                if(FAILED(openPage(environment.Get())))return startupError();
                return S_OK;
            }).Get());
}
void openEditor(){
    if(Desk::editing||Desk::waiting)return;
    if(Desk::requested!=L"migrate"&&Desk::requested!=L"fallback"&&prefs.view!=Book)showView(Book);
    cancelPress();openDock();Desk::waiting=true;
    KillTimer(service,Desk::FrameTimer);SetTimer(service,Desk::EditorTimer,16000,nullptr);
    auto result=CreateCoreWebView2EnvironmentWithOptions(nullptr,(userDir/L"WebView2").c_str(),nullptr,
        Callback<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(
            [](HRESULT hr,ICoreWebView2Environment* env){
                if(!Desk::waiting)return S_OK;
                if(FAILED(hr)||!env||FAILED(startView(env)))return startupError();
                return S_OK;
            }).Get());
    if(FAILED(result))startupError();
}
void leaveEditor(){
    KillTimer(service,Desk::EditorTimer);
    Desk::editorDirty=Desk::waiting=Desk::editing=false;
    if(!Desk::failed){
        Desk::release(false);
        Desk::resume();
    }
    if(composition)composition->put_RootVisualTarget(nullptr);
    if(controller){controller->put_IsVisible(FALSE);controller->Close();}
    web.Reset();composition.Reset();controller.Reset();visual.Reset();target.Reset();device.Reset();
    Desk::files("compact");
    extended=pressed=dragging=false;
    if(GetCapture()==window)ReleaseCapture();
    InvalidateRect(window,nullptr,FALSE);
    if(!hidden&&!IsIconic(window))ShowWindow(window,SW_SHOWNOACTIVATE);
    if(Desk::running)Update::confirmStart();
    delayTuck();
}
void mouse(UINT msg,WPARAM wp,LPARAM lp){
    if(!loaded||Desk::waiting)return;
    if(covered&&msg!=WM_MOUSELEAVE)cover(false);
    const bool down=msg==WM_LBUTTONDOWN||msg==WM_LBUTTONDBLCLK;
    if(down&&PaperTools::entry)PaperTools::finish();
    if(pressed&&(down||(msg==WM_MOUSEMOVE&&!(wp&MK_LBUTTON))))cancelPress();
    if(msg==WM_LBUTTONUP&&!pressed)return;
    POINT pt={GET_X_LPARAM(lp),GET_Y_LPARAM(lp)};
    DWORD delta=0;
    if(msg==WM_MOUSEWHEEL||msg==WM_MOUSEHWHEEL){
        delta=GET_WHEEL_DELTA_WPARAM(wp);ScreenToClient(window,&pt);
    }
    if(msg==WM_MOUSEMOVE&&!tracking&&GetCapture()!=window){
        TRACKMOUSEEVENT leave{sizeof leave,TME_LEAVE,window,0};
        TrackMouseEvent(&leave);tracking=true;
    }
    if(msg==WM_MOUSELEAVE){
        tracking=false;
        hotCorner=0;
        delayTuck();
        // 拖动中短暂越过窗沿时，保留画布收到的指针捕获。
        if(GetCapture()==window)return;
        pt={};wp=0;
    }
    if(tucked){
        if(down||(slideStart&&slideTo&&msg==WM_MOUSEMOVE))slide(0);
        return;
    }
    if(sizing){
        if(msg==WM_MOUSEMOVE||msg==WM_LBUTTONUP)resizeCorner(pt,msg==WM_LBUTTONUP);
        if(msg==WM_LBUTTONUP)finishResize();
        return;
    }
    if(!pressed&&(down||msg==WM_MOUSEMOVE)){
        int corner=cornerAt(pt);
        if(corner!=hotCorner){
            hotCorner=corner;
            if(corner&&composition)composition->SendMouseInput(COREWEBVIEW2_MOUSE_EVENT_KIND_LEAVE,COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS_NONE,0,{});
            cursor();
        }
        if(corner&&!down)return;
    }
    if(down){
        // 缩回桌面后，第一次按下先恢复网页焦点，再建立这次手势的鼠标捕获。
        if(!hotCorner&&controller)controller->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
        pressed=true;
        GetWindowRect(window,&dragOrigin);
        dragStart=pt;ClientToScreen(window,&dragStart);SetCapture(window);
        if(hotCorner){sizing=hotCorner;return;}
    }
    if(msg==WM_MOUSEMOVE&&dragging&&(wp&MK_LBUTTON)){
        POINT p=pt;ClientToScreen(window,&p);
        int x=dragOrigin.left+p.x-dragStart.x,y=dragOrigin.top+p.y-dragStart.y;
        auto r=workArea(MonitorFromPoint(p,MONITOR_DEFAULTTONEAREST));
        int w=width(dragOrigin),h=height(dragOrigin);
        x=std::clamp(x,int(r.left)-w+80,int(r.right)-80);
        y=std::clamp(y,int(r.top)-h/18,int(r.bottom)-90);
        moveWindowTo(x,y,w,h);
        return;
    }
    if(msg==WM_LBUTTONUP)pressed=false;
    if(!composition){
        if(msg==WM_MOUSEWHEEL&&(wp&MK_CONTROL)&&prefs.view==Paper)zoom(prefs.zoom+(GET_WHEEL_DELTA_WPARAM(wp)>0?10:-10));
        else if(msg==WM_MOUSEWHEEL&&!Desk::panel.empty())Desk::command(GET_WHEEL_DELTA_WPARAM(wp)>0?L"previous":L"next");
        else Desk::mouse(msg,pt);
    }else composition->SendMouseInput(static_cast<COREWEBVIEW2_MOUSE_EVENT_KIND>(msg),
        static_cast<COREWEBVIEW2_MOUSE_EVENT_VIRTUAL_KEYS>(GET_KEYSTATE_WPARAM(wp)),delta,pt);
    if(msg==WM_LBUTTONUP){
        if(dragging){finishDrag();cursor();}
        if(GetCapture()==window)ReleaseCapture();
        delayTuck();
    }
}

LRESULT CALLBACK controlWindow(HWND h, UINT msg, WPARAM w, LPARAM l){
    if(taskbarReady&&msg==taskbarReady&&loaded){
        addTray();
        if(!prefs.pinned&&prefs.view!=Book)PostMessage(window,viewMessage,prefs.view,0);
        return 0;
    }
    switch(msg){
    case Desk::toolMessage:PaperTools::run(reinterpret_cast<wstring*>(l));return 0;
    case PaperTools::resultMessage:PaperTools::complete(reinterpret_cast<PaperTools::Result*>(l));return 0;
    case PaperTools::fieldMessage:
        if(PaperTools::entry==reinterpret_cast<HWND>(l))PaperTools::finish(w!=0);
        return 0;
    case Thanks::synced:
        if(Thanks::worker.joinable())Thanks::worker.join();
        Thanks::busy=false;
        if(Desk::panel==L"about")PaperTools::wall(w?L"ok":L"failed");
        return 0;
    case Update::checked:
        if(w>=_countof(Update::labels))return 0;
        Update::status=Update::State(w);Update::nextVersion=ULONGLONG(l);Update::notify();PaperTools::update();return 0;
    case menuMessage:if(loaded)menu(w!=0);return 0;
    case trayMessage:
        if(l==WM_RBUTTONUP)PostMessage(service,menuMessage,0,0);
        if(l==WM_LBUTTONDBLCLK)PostMessage(service,recallMessage,0,0);
        return 0;
    case recallMessage:
        if(loaded){
            if(hidden||IsIconic(window)||prefs.view==Book)unhide();
            else showView(Book);
        }
        return 0;
    case changeMessage:execute(int(w));return 0;
    case editorMessage:openEditor();return 0;
    case returnMessage:leaveEditor();return 0;
    case WM_TIMER:
        if(w==Desk::FrameTimer){
            KillTimer(service,w);Desk::paused=false;
            if(!tucked&&!hidden&&!covered&&!sizing&&!Desk::waiting&&!IsIconic(window))Desk::call("tick");
            return 0;
        }
        if(w==Desk::ResizeTimer){
            KillTimer(service,w);
            if(!sizing&&!Desk::editing&&Desk::resizePending)Desk::resume();
            return 0;
        }
        if(w==Desk::RestTimer){
            KillTimer(service,w);
            if(Desk::running&&Desk::panel.empty()&&!extended&&!pressed&&!sizing&&!menuOpen&&!slideStart&&
                !hidden&&!tucked&&!covered&&!IsIconic(window)){
                Desk::call("rest");
                Desk::release(true);Desk::resting=true;Desk::restHour=Desk::timeSlot();
            }
            return 0;
        }
        if(w==Desk::ReleaseTimer){
            KillTimer(service,w);
            if(Desk::panel.empty()&&((tucked&&!slideStart)||covered||IsIconic(window)||hidden))Desk::release(tucked||covered);
            return 0;
        }
        if(w==Desk::EditorTimer){KillTimer(service,w);if(Desk::waiting)startupError();return 0;}
        if(w==4&&Update::automatic)Update::check();
        if(w==2){KillTimer(service,2);passThroughWebLayer();}
        if(w==3)dockTick();
        if(loaded&&!hidden&&w==1){
            keepAboveIcons();passThroughWebLayer();cover(obscured());
            if(!covered&&!tucked&&Desk::resting&&Desk::timeSlot()!=Desk::restHour)Desk::resume();
            if(!covered&&!tucked&&Desk::running&&GetTickCount64()-Desk::lastClock>8000){
                Desk::lastClock=GetTickCount64();Desk::call("clock");
            }
        }
        return 0;
    case WM_DISPLAYCHANGE:if(loaded&&!IsIconic(window))fit();return 0;
    case WM_TIMECHANGE:case WM_POWERBROADCAST:
        if(loaded&&!hidden&&!tucked&&(msg==WM_TIMECHANGE||w==PBT_APMRESUMEAUTOMATIC)){
            if(Desk::resting)Desk::resume();else Desk::call("clock");
        }
        return TRUE;
    case WM_ENDSESSION:if(w&&loaded&&!importing)store();return 0;
    }
    return DefWindowProc(h,msg,w,l);
}
LRESULT CALLBACK onWindow(HWND h,UINT msg,WPARAM w,LPARAM l){
    if(h!=window)return DefWindowProc(h,msg,w,l);
    switch(msg){
    case WM_NCCALCSIZE:return 0;
    case WM_NCHITTEST:return HTCLIENT;
    case WM_ERASEBKGND:return 1;
    case WM_PAINT:{
        PAINTSTRUCT ps{};
        auto dc=BeginPaint(h,&ps);Desk::paint(dc);EndPaint(h,&ps);return 0;
    }
    case WM_PRINT:case WM_PRINTCLIENT:Desk::paint(reinterpret_cast<HDC>(w));return 0;
    case WM_CTLCOLOREDIT:{
        auto dc=reinterpret_cast<HDC>(w);
        SetTextColor(dc,RGB(22,79,54));SetBkColor(dc,RGB(255,249,226));
        SetDCBrushColor(dc,RGB(255,249,226));return LRESULT(GetStockObject(DC_BRUSH));
    }
    case WM_KEYDOWN:
        if(!controller&&!Desk::waiting&&!(GetKeyState(VK_CONTROL)&0x8000)){
            if(w==VK_APPS){PostMessage(service,menuMessage,0,0);return 0;}
            const wchar_t* key=w==VK_TAB?(GetKeyState(VK_SHIFT)&0x8000?L"shiftTab":L"tab"):w==VK_RETURN||w==VK_SPACE?L"enter":
                w==VK_UP?L"up":w==VK_DOWN?L"down":w==VK_LEFT?L"previous":w==VK_RIGHT?L"next":w==VK_ESCAPE?L"escape":w==VK_HOME?L"today":
                w=='C'?L"compact":w=='M'?L"sound":w=='N'?L"notes":w=='P'?L"studio":nullptr;
            if(key){
                if(!(l&(1L<<30))||w==VK_TAB||w==VK_LEFT||w==VK_RIGHT||w==VK_UP||w==VK_DOWN)Desk::command(key);
                return 0;
            }
        }
        break;
    case WM_MOUSEACTIVATE:
        if(prefs.view!=Book)return HIWORD(l)==WM_LBUTTONDOWN?MA_ACTIVATE:MA_NOACTIVATE;
        break;
    case WM_SETCURSOR:
        if(LOWORD(l)==HTCLIENT){cursor();return TRUE;}
        break;
    case WM_LBUTTONDOWN:case WM_LBUTTONUP:case WM_LBUTTONDBLCLK:
    case WM_MOUSEMOVE:case WM_MOUSELEAVE:case WM_MOUSEWHEEL:case WM_MOUSEHWHEEL:
        mouse(msg,w,l);return 0;
    case WM_CANCELMODE:case WM_CAPTURECHANGED:cancelPress();break;
    case WM_RBUTTONUP:PostMessage(service,menuMessage,0,0);return 0;
    case WM_MOVE:if(controller)controller->NotifyParentWindowPositionChanged();return 0;
    case WM_SIZE:
        if(!controller&&loaded){
            if(w==SIZE_MINIMIZED)Desk::rest();
            else{region();Desk::redraw();}
        }
        if(controller){
            controller->put_IsVisible(w!=SIZE_MINIMIZED&&!hidden);
            if(w!=SIZE_MINIMIZED){
                RECT r{};GetClientRect(h,&r);controller->put_Bounds(r);
                region();
            }
        }
        return 0;
    case WM_DPICHANGED:if(loaded&&!dragging&&!sizing)fit();return 0;
    case viewMessage:showView(int(w));return 0;
    case saveMessage:{
        bool ok=saveImage();wstring{}.swap(saveData);
        send(wstring(LR"({"action":"save","ok":)")+flag(ok)+L",\"backup\":"+flag(saveBackup)+L"}");return 0;
    }
    case WM_CLOSE:
        if(PaperTools::working)return 0;
        if(PaperTools::entry)PaperTools::finish();
        if(Desk::running&&Desk::editorDirty&&!Desk::closing){Desk::command(L"quit");return 0;}
        if(Desk::editing&&Desk::editorDirty&&!Desk::closing){
            send(LR"({"action":"confirmClose"})");return 0;
        }
        if(loaded&&!importing)store();DestroyWindow(h);return 0;
    case WM_DESTROY:
        for(UINT timer=1;timer<=Desk::EditorTimer;timer++)KillTimer(service,timer);
        Desk::release(false);Desk::silence();
        if(tray.hWnd)Shell_NotifyIcon(NIM_DELETE,&tray);
        if(composition)composition->put_RootVisualTarget(nullptr);
        if(controller)controller->Close();
        web.Reset();composition.Reset();controller.Reset();visual.Reset();target.Reset();device.Reset();
        PostQuitMessage(0);return 0;
    }
    return DefWindowProc(h,msg,w,l);
}
// 从桌面快捷方式打开新版时，先让同一桌面的旧历页正常保存位置并退出。
bool retireOldView(HWND existing){
    DWORD pid=0,owner=0;
    GetWindowThreadProcessId(existing,&pid);
    HWND old=FindWindow(previousTitle,previousTitle);
    if(!old)old=FindWindowEx(desktopParent(),nullptr,previousTitle,previousTitle);
    if(!old||!IsWindowEnabled(old))return false;
    GetWindowThreadProcessId(old,&owner);
    if(!pid||owner!=pid)return false;
    HANDLE process=OpenProcess(SYNCHRONIZE|PROCESS_QUERY_LIMITED_INFORMATION,FALSE,pid);
    if(!process)return false;
    wchar_t path[MAX_PATH];DWORD n=MAX_PATH;
    bool done=QueryFullProcessImageName(process,0,path,&n)&&
        !wcscmp(PathFindFileName(path),L"岁时活历.exe")&&
        PostMessage(old,WM_CLOSE,0,0)&&WaitForSingleObject(process,4000)==WAIT_OBJECT_0;
    CloseHandle(process);
    return done;
}
int WINAPI wWinMain(HINSTANCE instance,HINSTANCE,PWSTR args,int show){
    if(!wcsncmp(args,L"--apply=",8))return Update::apply(args+8);
    SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    winrt::init_apartment(winrt::apartment_type::single_threaded);
    if(!wcsncmp(args,L"--choose=",9))return PaperTools::fileWindow(args+9);
    importing=!wcscmp(args,L"--import-v3");
    // 保留旧版的隐藏控制窗标识，防止两个版本同时写同一本历册。
    HWND existing=FindWindow(serviceClass,previousTitle);
    if(importing&&!existing)return 1;
    if(existing&&!importing){
        if(GetWindowLongPtr(existing,GWLP_USERDATA)>=54){
            PostMessage(existing,recallMessage,0,0);return 0;
        }
        if(!retireOldView(existing)){
            MessageBox(nullptr,L"请在托盘退出旧版岁时活历，再打开新版。",title,MB_OK|MB_ICONINFORMATION);
            return 0;
        }
    }
    PWSTR local=nullptr;
    if(FAILED(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&local)))return 1;
    userDir=std::filesystem::path(local)/title;CoTaskMemFree(local);
    wchar_t folder[MAX_PATH]{};
    if(GetEnvironmentVariable(L"WEBVIEW2_USER_DATA_FOLDER",folder,MAX_PATH)>0)userDir=std::filesystem::path(folder)/title;
    auto legacyDir=userDir.parent_path()/previousTitle;
    if(!std::filesystem::exists(userDir)&&std::filesystem::is_directory(legacyDir))userDir=legacyDir;
    std::filesystem::create_directories(userDir);
    if(!importing&&Update::startup(args))return 0;
    if(!importing&&userDir==legacyDir)Desk::migrateLogin();
    std::ifstream settings(userDir/L"layout-v2.dat",std::ios::binary);
    // 旧版止于两个窗口的矩形，缺少末尾的动效开关时保留原有布局。
    if(!settings.read((char*)&prefs,offsetof(Preferences,motion))||prefs.version<2||prefs.version>3||prefs.view<Paper||prefs.view>Book||prefs.zoom<60||prefs.zoom>160)prefs=Preferences{};
    else if(!settings.read((char*)&prefs.motion,sizeof prefs.motion)||prefs.motion!=0)prefs.motion=1;
    if(!settings.read((char*)&prefs.mark,sizeof prefs.mark)||prefs.mark<0||prefs.mark>=markCount)prefs.mark=0;
    settings.close();
    // 此字段旧版存静止待机，升级时不能把它当作贴边方向。
    if(prefs.version==2||prefs.edge<-1||prefs.edge>topEdge)prefs.edge=0;
    prefs.version=3;
    if(prefs.view==1)prefs.view=Paper;
    if(!importing)taskbarReady=RegisterWindowMessage(L"TaskbarCreated");
    WNDCLASS c{};
    c.hInstance=instance;c.lpszClassName=importing?L"SuiShi.Almanac.Import":serviceClass;c.lpfnWndProc=controlWindow;
    RegisterClass(&c);
    service=CreateWindowEx(WS_EX_TOOLWINDOW,c.lpszClassName,previousTitle,WS_POPUP,0,0,0,0,nullptr,nullptr,instance,nullptr);
    SetWindowLongPtr(service,GWLP_USERDATA,54);
    c.style=CS_DROPSHADOW;c.lpszClassName=PaperMenu::className;c.lpfnWndProc=PaperMenu::proc;
    RegisterClass(&c);
    c.style=CS_DBLCLKS;c.lpszClassName=title;c.lpfnWndProc=onWindow;
    c.hIcon=LoadIcon(instance,MAKEINTRESOURCE(1));
    RegisterClass(&c);
    if(!service)return 1;
    showView(importing?Book:prefs.view);
    if(!window)return 1;
    SetEnvironmentVariable(L"WEBVIEW2_DEFAULT_BACKGROUND_COLOR",L"00000000");
    if(!ink_init(winrt::to_string(userDir.wstring()).c_str()))return 1;
    bool fresh=Desk::files("exists")==L"false";
    bool legacy=fresh&&(GetFileAttributesW((userDir/L"WebView2"/L"EBWebView").c_str())!=INVALID_FILE_ATTRIBUTES||
        GetFileAttributesW((userDir.parent_path()/L"EBWebView").c_str())!=INVALID_FILE_ATTRIBUTES);
    Desk::guide=fresh&&!legacy;
    if(importing&&!legacy)return 1;
    // 在临时进程接续旧历册，读完即退出。主窗口不加载浏览器组件。
    if(legacy&&!importing){
        if(HANDLE child=Update::run(Update::app,L"--import-v3")){
            DWORD code=1;
            while(MsgWaitForMultipleObjects(1,&child,FALSE,INFINITE,QS_ALLINPUT)==WAIT_OBJECT_0+1){
                MSG message{};
                while(PeekMessage(&message,nullptr,0,0,PM_REMOVE)){
                    if(message.message==WM_QUIT){CloseHandle(child);return 1;}
                    TranslateMessage(&message);DispatchMessage(&message);
                }
            }
            GetExitCodeProcess(child,&code);
            CloseHandle(child);
            if(code||Desk::files("exists")!=L"true"){
                if(!Update::started){
                    if(code==1){Desk::requested=L"migrate";Desk::waiting=true;startupError();}
                    else MessageBox(window,L"未能接续旧历册，原数据已保留。请检查可用空间后重试。",title,MB_ICONWARNING);
                }
                return 1;
            }
            legacy=false;
        }
    }
    loaded=true;
    if(!importing){Update::loadedPage();addTray();SetTimer(service,1,1150,nullptr);}
    if(legacy){
        Desk::requested=L"migrate";openEditor();
    }else{
        Desk::resume();
        if(Desk::running)Update::confirmStart();
        const bool minimized=prefs.view==Book&&(show==SW_SHOWMINNOACTIVE||show==SW_SHOWMINIMIZED||show==SW_MINIMIZE);
        ShowWindow(window,minimized?SW_SHOWMINNOACTIVE:SW_SHOWNOACTIVATE);keepAboveIcons();delayTuck();
    }
    MSG msg{};
    while(GetMessage(&msg,nullptr,0,0)>0){
        TranslateMessage(&msg);DispatchMessage(&msg);
    }
    if(importing){DestroyWindow(window);return int(msg.wParam);}
    if(Thanks::worker.joinable())Thanks::worker.join();
    if(PaperTools::worker.joinable())PaperTools::worker.join();
    if(Update::worker.joinable())Update::worker.join();
    return 0;
}
