import json,base64,numpy as np
D=json.load(open('scene.json'))
def dec(s,t): return np.frombuffer(base64.b64decode(s),t)
S={}
for k,v in D['shapes'].items():
    P=dec(v['positions'],np.float32).reshape(-1,3); N=dec(v['normals'],np.float32).reshape(-1,3); I=dec(v['indices'],np.uint32).reshape(-1,3); S[k]=(P,N,I)
B=[]
for b in D['bodies']:
    P,N,I=S[b['shape']]; M=np.array(b['matrix'],float).reshape(4,4)
    B.append(dict(name=b['id'],P=P,N=N,I=I,M=M,color=b['color'],mat=b['material'],shape=b['shape'],file=b['file']))
import os
O='raw/'; os.makedirs(O,exist_ok=True); L=[]
R=lambda M:(M.T if abs(M[3,:3]).sum()>1 else M)
done={}
for b in B:
    n=b['name'].split('#')[1]; M=R(b['M'])
    if b['shape'] not in done:
        done[b['shape']]=n; b['P'].astype('f4').tofile(O+n+'.pos'); b['I'].astype('u4').tofile(O+n+'.idx')
    L.append(dict(name=n,src=done[b['shape']],m=M.flatten().tolist(),color=b['color'],mat=b['mat'],nv=len(b['P']),nt=len(b['I'])))
json.dump(L,open(O+'list.json','w'))
print(len(done)); print([ (l['name'],l['src']) for l in L if l['src']!=l['name']])
for l in L:
    if l['name'] in('sleigh_body','sleigh_right_reindeer_coat','sleigh_left_reindeer_coat','cabin_logs','santa_face','gift_box','gift_bow','tall_spruce_1_boughs','tall_spruce_2_boughs','broad_spruce_1_boughs','young_spruce_1_boughs','log_bark','lantern_frame'): print(l['name'],l['src'],np.round(np.array(l['m']).reshape(4,4)[:3],3).tolist())
