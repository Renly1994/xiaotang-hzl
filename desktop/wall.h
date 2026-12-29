#pragma once
#include <winhttp.h>
#include <cstring>
#include <memory>

extern "C" bool ink_wall(const BYTE*,size_t,const char*);
// 只在用户点击刷新时请求公开画版，不带账户凭据、历册或相片。
namespace Thanks {
constexpr UINT synced=WM_APP+25;
std::thread worker;
bool busy=false;
using Handle=std::unique_ptr<void,decltype(&WinHttpCloseHandle)>;
bool download(HINTERNET host,const wstring& file,std::vector<BYTE>& result,size_t limit){
    auto route=L"/xiaotang-daozai/supporters/v1/"+file;
    Handle request(WinHttpOpenRequest(host,L"GET",route.c_str(),nullptr,WINHTTP_NO_REFERER,
        WINHTTP_DEFAULT_ACCEPT_TYPES,WINHTTP_FLAG_SECURE|WINHTTP_FLAG_REFRESH),WinHttpCloseHandle);
    if(!request)return false;
    DWORD disabled=WINHTTP_DISABLE_REDIRECTS|WINHTTP_DISABLE_COOKIES|WINHTTP_DISABLE_AUTHENTICATION;
    if(!WinHttpSetOption(request.get(),WINHTTP_OPTION_DISABLE_FEATURE,&disabled,sizeof disabled)||
       !WinHttpSendRequest(request.get(),nullptr,0,nullptr,0,0,0)||!WinHttpReceiveResponse(request.get(),nullptr))return false;
    DWORD status=0,n=sizeof status;
    if(!WinHttpQueryHeaders(request.get(),WINHTTP_QUERY_STATUS_CODE|WINHTTP_QUERY_FLAG_NUMBER,nullptr,&status,&n,nullptr)||status!=200)return false;
    BYTE bytes[16384];
    size_t start=result.size();
    do{
        if(!WinHttpReadData(request.get(),bytes,sizeof bytes,&n)||result.size()-start+n>limit)return false;
        result.insert(result.end(),bytes,bytes+n);
    }while(n);
    return result.size()>start;
}
bool sync(const wstring& current){
    Handle session(WinHttpOpen(L"Xiaotang-HZL/4.1",WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,nullptr,nullptr,0),WinHttpCloseHandle);
    if(!session||!WinHttpSetTimeouts(session.get(),3000,4000,4000,5000))return false;
    Handle host(WinHttpConnect(session.get(),L"renly1994.github.io",INTERNET_DEFAULT_HTTPS_PORT,0),WinHttpCloseHandle);
    std::vector<BYTE> raw;
    if(!host||!download(host.get(),L"supporters.json",raw,8192))return false;
    auto metadata=JsonObject::Parse(winrt::to_hstring(std::string(raw.begin(),raw.end())));
    wstring v=metadata.GetNamedString(L"version").c_str();
    auto count=metadata.GetNamedNumber(L"count");
    if(v.size()!=24||v.find_first_not_of(L"0123456789abcdef")!=wstring::npos||count<6||count>440||count!=int(count))return false;
    if(current==v)return true;
    auto recent=L"recent-"+v+L".webp",wall=L"wall-"+v+L".webp";
    if(metadata.GetNamedString(L"recent")!=recent||metadata.GetNamedString(L"wall")!=wall)return false;
    std::vector<BYTE> data(8);
    if(!download(host.get(),recent,data,256000))return false;
    DWORD header[]={DWORD(count),DWORD(data.size()-8)};
    memcpy(data.data(),header,8);
    return download(host.get(),wall,data,4194304)&&ink_wall(data.data(),data.size(),winrt::to_string(v).c_str());
}
void refresh(wstring current){
    if(busy)return;
    busy=true;
    worker=std::thread([current](){
        bool ok=false;
        try{winrt::init_apartment();ok=sync(current);}catch(...){}
        PostMessageW(service,synced,ok,0);
    });
}
}
