import numpy as np, sys, json
W,H=1080,1920
def proj(pose, pts):
    pos=np.array(pose['pos'],float); tg=np.array(pose['target'],float); fov=pose['fov']
    f=tg-pos; f/=np.linalg.norm(f); up=np.array([0,1,0.]); r=np.cross(f,up); r/=np.linalg.norm(r); u=np.cross(r,f)
    th=np.tan(np.radians(fov)/2); out=[]
    for p in pts:
        d=np.array(p,float)-pos; z=d@f
        if z<=0: out.append(None); continue
        x=(d@r)/(z*th*W/H); y=(d@u)/(z*th)
        out.append((round((x+1)/2*W), round((1-y)/2*H)))
    return out
if __name__=="__main__":
    pose=json.loads(sys.argv[1]); pts=json.loads(sys.argv[2]); print(proj(pose,pts))
