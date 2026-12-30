// Scanline projection for rectified, parallel cameras. The Blender Z pass stores axial metres.
// New samples are reprojected into both colour buffers and resolved against their own Z buffers.
#include <algorithm>
#include <cmath>
#include <vector>
#include <thread>
#include <cstdint>
using namespace std;
struct RGB {float a,b,c;};
static RGB mix(RGB a,RGB b,float t){
    return {a.a+(b.a-a.a)*t,a.b+(b.b-a.b)*t,a.c+(b.c-a.c)*t};
}
struct Pixel { RGB c; float z; };
static inline void write(Pixel& dst,RGB val,float z) {
    if(z>dst.z)dst={val,z};
}
static void deposit(Pixel* line,const uint8_t* rgb,const float* dis,int w,float travel) {
    std::fill(line,line+w,Pixel{{0,0,0},-1});
    float pos0=0,z0=0;
    RGB prev={0,0,0};
    for(int x=0;x<w;x++){
        float z=dis[x],pos=x+z*travel;
        const auto* src=rgb+x*3;
        RGB col={(float)src[0],(float)src[1],(float)src[2]};
        const bool jump=std::abs(z-z0)>3.5f;
        if(x&&!jump&&pos>pos0){
            int first=max(0,(int)std::ceil(pos0)),last=min(w-1,int(floor(pos)));
            for(int i=first;i<=last;i++){
                float f=(i-pos0)/(pos-pos0);
                write(line[i],mix(prev,col,f),z0+(z-z0)*f);
            }
        }
        if(x==0||jump||x==w-1){
            int at=(int)floor(pos+.5f),back=(int)floor(pos0+.5f);
            if(at>=0&&at<w)write(line[at],col,z);
            if(x&&back>=0&&back<w)write(line[back],prev,z0);
        }
        prev=col;z0=z;pos0=pos;
    }
}
extern "C" void stereo(const uint8_t* L,const uint8_t* R,const float* dL,const float* dR,
                       int w,int h,float t,float orientation,uint8_t* pixels){
    auto rows=[&](int lo,int hi) {
        vector<Pixel> a(w),b(w);
        for(int y=lo;y<hi;y++){
            const int offset=y*w;
            deposit(a.data(),L+3*offset,dL+offset,w,-t*orientation);
            deposit(b.data(),R+3*offset,dR+offset,w,(1-t)*orientation);
            for(int x=0;x<w;x++){
                Pixel left=a[x],right=b[x];
                if(left.z<0 || right.z<0 || abs(left.z-right.z)>3.75f){
                    a[x]=(left.z>right.z?left:right);
                }else{
                    a[x].c=mix(left.c,right.c,t*t*(3-2*t));
                }
            }
            // Only positions occluded in both views need a background sample.
            for(int x=0;x<w;){
                if(a[x].z>=0){x++;continue;}
                int end=x;while(end<w&&a[end].z<0)end++;
                if(x==0&&end==w)break;
                Pixel left=x>0?a[x-1]:a[end],right=end<w?a[end]:left;
                if(abs(left.z-right.z)>6){
                    if(left.z<right.z)right=left;else left=right;
                }
                for(int i=x;i<end;i++)a[i].c=mix(left.c,right.c,float(i-x+1)/(end-x+1));
                x=end;
            }
            for(int x=0;x<w;x++){
                auto q=pixels+(offset+x)*3;const auto& c=a[x].c;
                q[0]=uint8_t(c.a+.5f);q[1]=uint8_t(c.b+.5f);q[2]=uint8_t(c.c+.5f);
            }
        }
    };
    std::thread pool[5];
    for(int j=0;j<5;j++)pool[j]=std::thread(rows,h*j/6,h*(j+1)/6);
    rows(h*5/6,h);
    for(auto& thread:pool)thread.join();
}
