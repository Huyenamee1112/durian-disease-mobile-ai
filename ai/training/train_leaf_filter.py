"""Train a local binary MobileNetV2 head on explicitly separated source groups.
Input: DATA/{train,val,test}/{not_leaf,leaf}/ images (subfolders allowed).
Split by capture session/person/orchard BEFORE running; never add disease test photos.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path
import torch
from torch import nn
from torch.utils.data import Dataset, DataLoader
from torchvision import models, transforms
from PIL import Image, ImageOps
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'apps/recognition_app'))
from model_service import prepare_image, pad_to_square
CLASSES=['not_leaf','leaf']

class Images(Dataset):
    def __init__(self, rows, train=False):
        self.rows=rows; self.train=train
        self.aug=transforms.Compose([transforms.RandomHorizontalFlip(),transforms.RandomRotation(15)])
    def __len__(self): return len(self.rows)
    def __getitem__(self,i):
        p,y=self.rows[i]
        with Image.open(p) as raw: image=ImageOps.exif_transpose(raw).convert('RGB')
        if self.train: image=self.aug(pad_to_square(image))
        return prepare_image(image,224).squeeze(0),y

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--data',type=Path,required=True);ap.add_argument('--output',type=Path,required=True);ap.add_argument('--epochs',type=int,default=15);args=ap.parse_args()
    if args.output.exists(): raise ValueError('Output exists: choose a new directory')
    torch.manual_seed(42);rows={};seen={};manifest=[]
    for split in ['train','val','test']:
        rows[split]=[]
        for y,label in enumerate(CLASSES):
            files=sorted(p for p in (args.data/split/label).rglob('*') if p.suffix.lower() in {'.jpg','.jpeg','.png','.webp'})
            if len(files)<10: raise ValueError(f'Need at least 10 real examples in {split}/{label}; more and independent groups are recommended')
            for p in files:
                with Image.open(p) as im:
                    im=ImageOps.exif_transpose(im).convert('RGB');h=hashlib.sha256(str(im.size).encode()+im.tobytes()).hexdigest()
                if h in seen: raise ValueError(f'Duplicate decoded pixels: {p} and {seen[h]}')
                seen[h]=str(p);rows[split].append((str(p),y));manifest.append(dict(path=str(p),split=split,label=label,pixel_sha256=h))
    loaders={s:DataLoader(Images(r,s=='train'),batch_size=16,shuffle=s=='train',num_workers=0) for s,r in rows.items()}
    model=models.mobilenet_v2(weights=models.MobileNet_V2_Weights.IMAGENET1K_V2)
    for p in model.parameters():p.requires_grad=False
    model.classifier[1]=nn.Linear(model.last_channel,2)
    opt=torch.optim.AdamW(model.classifier.parameters(),lr=1e-3,weight_decay=1e-4)
    counts=torch.bincount(torch.tensor([y for _,y in rows['train']]),minlength=2)
    lossfn=nn.CrossEntropyLoss(weight=counts.sum()/(2*counts.float()))
    def evaluate(split):
        model.eval();ps=[];ys=[]
        with torch.inference_mode():
            for x,y in loaders[split]:ps.extend(model(x).softmax(1)[:,1].tolist());ys.extend(y.tolist())
        return torch.tensor(ps),torch.tensor(ys)
    def metrics(p,y,t):
        pred=p>=t
        return dict(leaf_recall=float(pred[y==1].float().mean()),non_leaf_false_accept_rate=float(pred[y==0].float().mean()))
    best=None;history=[]
    for epoch in range(1,args.epochs+1):
        model.eval();model.classifier.train() # frozen feature batchnorm stays in eval
        for x,y in loaders['train']:
            opt.zero_grad();loss=lossfn(model(x),y);loss.backward();opt.step()
        p,y=evaluate('val');eligible=[]
        for t in torch.linspace(.05,.99,95).tolist():
            m=metrics(p,y,t)
            if m['non_leaf_false_accept_rate']<=.05 and m['leaf_recall']>=.5:eligible.append((m['leaf_recall']-m['non_leaf_false_accept_rate'],t,m))
        history.append(dict(epoch=epoch,eligible_thresholds=len(eligible)))
        if eligible:
            score,t,m=max(eligible,key=lambda z:(z[0],z[1]))
            if best is None or score>best[0]:best=(score,t,epoch,{k:v.clone() for k,v in model.state_dict().items()},m)
    if best is None:raise RuntimeError('Validation unsuitable: no threshold meets configured criteria. Collect better data; no deployable checkpoint saved.')
    _,t,epoch,weights,val=best;model.load_state_dict(weights);p,y=evaluate('test');test=metrics(p,y,t)
    args.output.mkdir(parents=True)
    torch.save(dict(state_dict=weights,classes=CLASSES,threshold=t),args.output/'best.pth')
    (args.output/'report.json').write_text(json.dumps(dict(seed=42,selected_epoch=epoch,threshold=t,validation=val,test=test,counts={k:len(v) for k,v in rows.items()},history=history,limitations='Fixed split; validation criteria are empirical, not guarantees. Test does not select checkpoint or threshold.'),indent=2))
    (args.output/'manifest.json').write_text(json.dumps(manifest,indent=2))
    print('Saved checkpoint and held-out evaluation:',args.output)
if __name__=='__main__':main()
