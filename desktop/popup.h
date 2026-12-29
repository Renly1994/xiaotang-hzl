// 桌面、全卷和托盘沿用同一张纸菜单。原生弹窗可跨出小窗边界。
namespace PaperMenu {
constexpr wchar_t className[]=L"SuiShi.Almanac.Popup";
constexpr int W=236,H=266,More=101,Back=102,Styles=103,FirstMark=110;
constexpr COLORREF green=RGB(21,79,55),red=RGB(163,47,34),rice=RGB(255,250,240);
constexpr COLORREF ink=RGB(38,61,50),muted=RGB(108,106,89),rule=RGB(217,212,194);
HWND popup;
int pageId;
int dpi, selected, down;
struct Item {int id;wstring label;RECT rect;int checked;bool enabled;};
std::vector<Item> items;
int px(int n){return MulDiv(n,dpi,96);}
int menuHeight(){return pageId==More?226:pageId==Styles?252:H;}
void layout(){
    items.clear();
    auto add=[](int id,const wstring& label,int y,int state=-1,int a=7,int b=W-7,bool enabled=true){
        items.push_back({id,label,{a,y-19,b,y+19},state,enabled});
    };
    if(pageId==Styles){
        add(Back,L"收起样式",27);
        for(int i=0;i<markCount;i++)add(FirstMark+i,marks[i].name,76+i*38);
    }else if(pageId==More){
        add(Back,L"小窗调节",27);
        add(Frozen,L"锁定位置",76,prefs.locked);
        add(Sound,L"交互声音",114,!prefs.muted);
        add(Motion,L"画面动效",152,prefs.motion);
        add(Smaller,L"－",201,-1,7,81,prefs.zoom>60);
        add(Reset,std::to_wstring(prefs.zoom)+L"%",201,-1,81,155);
        add(Bigger,L"＋",201,-1,155,W-7,prefs.zoom<160);
    }else{
        bool mini=prefs.view==Paper;
        add(mini?ToBook:ToPaper,mini?L"展开全卷":L"收回小窗",28,-1,7,126);
        add(Studio,L"照相馆",28,-1,126,W-7);
        if(mini)add(Dock,L"贴边收起",79,prefs.edge!=0);
        add(Pin,L"始终置顶",mini?117:79,prefs.pinned);
        add(Styles,L"收起样式",mini?155:117);
        if(mini)add(More,L"小窗调节",193);
        else{
            add(Sound,L"交互声音",155,!prefs.muted);
            add(Motion,L"画面动效",193,prefs.motion);
        }
        add(Options,L"设置",242,-1,7,63);
        add(About,L"关于",242,-1,63,118);
        add(Hide,hidden||IsIconic(window)?L"显示":L"隐藏",242,-1,118,173);
        add(Exit,L"退出",242,-1,173,W-7);
    }
}
int hit(LPARAM point){
    POINT p={MulDiv(GET_X_LPARAM(point),96,dpi),MulDiv(GET_Y_LPARAM(point),96,dpi)};
    for(auto &i:items)if(i.enabled&&PtInRect(&i.rect,p))return i.id;
    return 0;
}
void paint(HWND h,HDC dest){
    RECT client;GetClientRect(h,&client);
    // 图案放大绘制后缩回，文字按屏幕分辨率单独排印。
    constexpr int sample=3;
    auto dot=[&](int n){return MulDiv(n,dpi*sample,96);};
    int wArt=width(client)*sample,hArt=height(client)*sample;
    auto c=CreateCompatibleDC(dest);
    auto art=CreateCompatibleBitmap(dest,wArt,hArt);
    auto old=SelectObject(c,art);
    auto fill=[&](int x,int y,int w,int v,COLORREF color,int radius=0){
        RECT r={dot(x),dot(y),dot(x+w),dot(y+v)};
        SetDCBrushColor(c,color);
        if(!radius){FillRect(c,&r,(HBRUSH)GetStockObject(DC_BRUSH));return;}
        auto brush=SelectObject(c,GetStockObject(DC_BRUSH));
        auto pen=SelectObject(c,GetStockObject(NULL_PEN));
        RoundRect(c,r.left,r.top,r.right+1,r.bottom+1,dot(radius),dot(radius));
        SelectObject(c,pen);SelectObject(c,brush);
    };
    auto line=[&](int x,int y,int a,int b,COLORREF color,int weight=1){
        auto pen=CreatePen(PS_SOLID,dot(weight),color);
        auto last=SelectObject(c,pen);
        MoveToEx(c,dot(x),dot(y),nullptr);LineTo(c,dot(a),dot(b));
        SelectObject(c,last);DeleteObject(pen);
    };
    struct Label{wstring s;int x,y,size;COLORREF col;bool bold,left;};
    std::vector<Label> labels;
    auto text=[&](const wstring& s,int x,int y,int size,COLORREF col,bool bold=false,bool left=false){
        labels.push_back({s,x,y,size,col,bold,left});
    };
    fill(0,0,W+1,menuHeight()+1,rice);
    fill(0,0,21,3,red);fill(21,0,W-21,3,green);
    line(17,pageId?51:54,W-17,pageId?51:54,rule);
    if(pageId!=Styles)line(17,menuHeight()-49,W-17,menuHeight()-49,rule);
    if(!pageId)line(126,20,126,37,rule);
    for(auto &i:items){
        auto r=i.rect;
        bool on=i.id==selected&&i.enabled;
        int y=(r.top+r.bottom)/2;
        COLORREF col=on?green:ink;
        if(on)fill(r.left+1,y-17,width(r)-2,34,i.id==Exit?RGB(249,232,220):RGB(237,238,222),6);
        auto stroke=[&](int x,int v,int a,int b){line(x,y+v,a,y+b,col);};
        if(i.id==Back){
            col=muted;
            stroke(26,-5,21,0);stroke(21,0,26,5);
            text(i.label,W/2,y,16,ink,true);
        }else if(i.id==ToBook||i.id==ToPaper||i.id==Studio){
            col=green;
            if(i.id==ToBook){
                for(int s:{-1,1}){
                    stroke(30,6,30+s*8,5);stroke(30,-5,30+s*8,-6);stroke(30+s*8,-6,30+s*8,6);
                }
                stroke(30,-5,30,7);
            }else if(i.id==ToPaper){
                for(int a:{23,37})stroke(a,-5,a,7);
                for(int a:{-5,-1,7})stroke(23,a,38,a);
                for(int a:{26,34})stroke(a,-7,a,-3);
                stroke(28,1,32,1);stroke(30,1,30,5);
            }else{
                stroke(142,6,142,-4);stroke(142,-4,146,-4);stroke(146,-4,147,-6);
                stroke(147,-6,153,-6);stroke(153,-6,154,-4);stroke(154,-4,158,-4);
                stroke(158,-4,158,6);stroke(158,6,141,6);
                auto pen=CreatePen(PS_SOLID,dot(1),col);
                auto prev=SelectObject(c,pen);auto brush=SelectObject(c,GetStockObject(NULL_BRUSH));
                Ellipse(c,dot(147),dot(y-3),dot(154),dot(y+4));
                SelectObject(c,brush);SelectObject(c,prev);DeleteObject(pen);
            }
            text(i.label,i.id==Studio?190:79,y,16,green,true);
        }else if(i.id>=FirstMark){
            switch(i.id-FirstMark){
            case 0:
                stroke(22,-3,46,-3);stroke(28,-3,30,3);stroke(38,3,40,-3);stroke(30,3,39,3);break;
            case 1:{
                POINT arc[]={{dot(22),dot(y-2)},{dot(30),dot(y+5)},{dot(38),dot(y+5)},{dot(46),dot(y-2)}};
                auto pen=CreatePen(PS_SOLID,dot(1),col);
                auto prev=SelectObject(c,pen);PolyBezier(c,arc,4);SelectObject(c,prev);DeleteObject(pen);break;
            }
            case 2:
                fill(22,y-2,24,4,rule);
                for(int j=23;j<46;j+=4)stroke(j,0,j+2,0);
                break;
            case 3:
                fill(22,y-1,14,2,green);fill(36,y-1,10,2,red);break;
            case 4:
                for(int j=22;j<46;j+=5)line(j,y,j+2,y,muted);
                break;
            }
            text(i.label,60,y,16,col,false,true);
            if(i.id-FirstMark==prefs.mark){
                line(202,y,206,y+4,green,2);line(206,y+4,214,y-4,green,2);
            }
        }else if(width(r)<W-14){
            bool resetHint=on&&i.id==Reset&&prefs.zoom!=100;
            col=!i.enabled?RGB(179,176,160):on?(i.id==Exit?red:green):pageId?ink:muted;
            text(resetHint?L"复位":i.label,(r.left+r.right)/2,y,i.id==Smaller||i.id==Bigger?18:15,col);
        }else{
            text(i.label,19,y,16,col,false,true);
            if(i.checked!=-1){
                fill(190,y-7,27,15,i.checked?green:RGB(180,180,164),15);
                fill(i.checked?204:192,y-5,11,11,rice,11);
            }else{
                if(i.id==Styles)text(marks[prefs.mark].name,181,y,14,muted);
                col=muted;
                stroke(208,-5,213,0);stroke(213,0,208,5);
            }
        }
    }
    auto page=CreateCompatibleBitmap(dest,width(client),height(client));
    auto scaled=CreateCompatibleDC(dest);
    auto before=SelectObject(scaled,page);
    SetStretchBltMode(scaled,HALFTONE);
    SetBrushOrgEx(scaled,0,0,nullptr);
    StretchBlt(scaled,0,0,width(client),height(client),c,0,0,wArt,hArt,SRCCOPY);
    SelectObject(c,old);DeleteObject(art);DeleteDC(c);
    SetBkMode(scaled,TRANSPARENT);
    for(const auto& [s,x,y,size,col,bold,left]:labels){
        auto font=CreateFont(-px(size),0,0,0,bold?FW_BOLD:FW_NORMAL,FALSE,FALSE,FALSE,DEFAULT_CHARSET,OUT_DEFAULT_PRECIS,
            CLIP_DEFAULT_PRECIS,CLEARTYPE_QUALITY,DEFAULT_PITCH|FF_ROMAN,L"STZhongsong");
        auto prev=SelectObject(scaled,font);
        RECT rect={left?px(x):0,px(y-15),left?px(W):px(2*x),px(y+15)};
        SetTextColor(scaled,col);DrawText(scaled,s.c_str(),-1,&rect,(left?DT_LEFT:DT_CENTER)|DT_VCENTER|DT_SINGLELINE|DT_NOPREFIX);
        SelectObject(scaled,prev);DeleteObject(font);
    }
    BitBlt(dest,0,0,width(client),height(client),scaled,0,0,SRCCOPY);
    SelectObject(scaled,before);DeleteObject(page);DeleteDC(scaled);
}
void choose(int id){
    if(!id)return;
    if(id==More||id==Styles||id==Back){
        pageId=id==Back?0:id;selected=0;
        SetWindowPos(popup,nullptr,0,0,px(W),px(menuHeight()),SWP_NOMOVE|SWP_NOZORDER|SWP_NOACTIVATE);
    }else if(id>=FirstMark&&id<FirstMark+markCount){
        prefs.mark=id-FirstMark;
        docking();store();DestroyWindow(popup);return;
    }else if(!pageId){
        DestroyWindow(popup);
        if((id==Pin||id==Dock)&&(hidden||IsIconic(window)))unhide();
        execute(id);return;
    }else execute(id);
    layout();InvalidateRect(popup,nullptr,FALSE);
}
LRESULT CALLBACK proc(HWND h,UINT msg,WPARAM w,LPARAM l){
    switch(msg){
    case WM_PAINT:{PAINTSTRUCT ps;auto dc=BeginPaint(h,&ps);paint(h,dc);EndPaint(h,&ps);return 0;}
    case WM_PRINTCLIENT:paint(h,(HDC)w);return 0;
    case WM_ERASEBKGND:return 1;
    case WM_SETCURSOR:SetCursor(almanacCursor(selected?L"point":L"plain"));return TRUE;
    case WM_MOUSEMOVE:{
        int id=hit(l);
        if(selected!=id){
            selected=id;SetCursor(almanacCursor(id?L"point":L"plain"));InvalidateRect(h,nullptr,FALSE);
        }
        return 0;
    }
    case WM_LBUTTONDOWN:
        down=hit(l);
        if(!down){RECT r;GetClientRect(h,&r);if(!PtInRect(&r,{GET_X_LPARAM(l),GET_Y_LPARAM(l)}))DestroyWindow(h);}
        return 0;
    case WM_LBUTTONUP:
        if(down&&down==hit(l))choose(down);
        down=0;return 0;
    case WM_KEYDOWN:{
        if(w==VK_ESCAPE||w==VK_LEFT){if(pageId)choose(Back);else DestroyWindow(h);return 0;}
        if(w==VK_RIGHT&&(selected==More||selected==Styles)){choose(selected);return 0;}
        if(w==VK_RETURN||w==VK_SPACE){choose(selected);return 0;}
        if(w==VK_UP||w==VK_DOWN||w==VK_TAB){
            int n=int(items.size()),k=0,step=w==VK_UP?-1:1;
            while(k<n&&items[k].id!=selected)k++;
            if(k==n&&step>0)k=-1;
            do{k=(k+n+step)%n;}while(!items[k].enabled);
            selected=items[k].id;InvalidateRect(h,nullptr,FALSE);return 0;
        }
        break;
    }
    case WM_ACTIVATE:if(LOWORD(w)!=WA_INACTIVE)break;[[fallthrough]];
    case WM_RBUTTONDOWN:case WM_CANCELMODE:case WM_CAPTURECHANGED:
        if(popup==h)PostMessage(h,WM_CLOSE,0,0);
        return 0;
    case WM_DESTROY:
        popup=nullptr;
        if(GetCapture()==h)ReleaseCapture();
        menuOpen=false;delayTuck();return 0;
    }
    return DefWindowProc(h,msg,w,l);
}
}
void menu(bool styles){
    using namespace PaperMenu;
    if(popup){DestroyWindow(popup);return;}
    POINT p{};GetCursorPos(&p);
    auto monitor=MonitorFromPoint(p,MONITOR_DEFAULTTONEAREST);
    auto r=workArea(monitor);
    dpi=dpiFor(monitor);
    int w=px(W),h=px(H);
    int x=std::clamp(p.x+w>r.right?p.x-w:p.x,r.left,r.right-w);
    int y=std::clamp(p.y+h>r.bottom?p.y-h:p.y,r.top,r.bottom-h);
    pageId=styles?Styles:0;selected=down=0;layout();
    popup=CreateWindowEx(WS_EX_TOOLWINDOW|WS_EX_TOPMOST,className,title,WS_POPUP,x,y,w,px(menuHeight()),service,nullptr,GetModuleHandle(nullptr),nullptr);
    if(!popup)return;
    menuOpen=true;openDock();send(LR"({"action":"menu"})");
    DWORD corner=DWMWCP_ROUNDSMALL;
    DwmSetWindowAttribute(popup,DWMWA_WINDOW_CORNER_PREFERENCE,&corner,sizeof corner);
    ShowWindow(popup,SW_SHOW);SetForegroundWindow(popup);SetFocus(popup);SetCapture(popup);
}
