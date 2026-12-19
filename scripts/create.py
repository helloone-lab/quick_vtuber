"""Create a new avatar project. Python 3.9+, Node.js for serving."""
import argparse
import hashlib
import json
import shutil
import struct
import tarfile
import tempfile
import urllib.request
from pathlib import Path

VERSION = '0.10.22-rc.20250304'
ROOT = Path(__file__).resolve().parents[1]
MODELS = 'https://storage.googleapis.com/mediapipe-models/'
FILES = [
    ('vision.tgz', f'https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-{VERSION}.tgz', '22394f64b4ad92d1e97a586ea08002d73735a390b726af40beac9bb3b0cc6563'),
    ('face.task', MODELS+'face_landmarker/face_landmarker/float16/1/face_landmarker.task', '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff'),
    ('package/pose-lite.task', MODELS+'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a'),
]
def build(args, dest):
    shutil.copytree(ROOT/'assets/studio', dest)
    parts = json.loads(args.layers.read_text(encoding='utf-8-sig')) if args.layers else [{'src':str(args.png.resolve()), 'role':'portrait'}]
    if not isinstance(parts,list) or not parts:
        raise ValueError('需要至少一个图层')
    size = None
    (dest/'assets-rebuilt').mkdir()
    roles = set('portrait body head fringe iris brow cheek eye-open eye-half eye-closed mouth-rest mouth-small mouth-open sleeve-left sleeve-right'.split())
    for i, part in enumerate(parts):
        src = (args.layers.parent if args.layers else Path.cwd())/part['src']
        with src.open('rb') as stream:
            header = stream.read(24)
        if header[:8] != b'\x89PNG\r\n\x1a\n' or part['role'] not in roles:
            raise ValueError(f'无效 PNG 或图层类型：{src}')
        dims = struct.unpack('>II', header[16:24])
        rect=part.get('rect')
        if rect is not None and (i==0 or not isinstance(rect,list) or len(rect)!=4 or not all(isinstance(v,(int,float)) for v in rect) or min(rect)<0 or min(rect[2:])<=0 or rect[0]+rect[2]>1.000001 or rect[1]+rect[3]>1.000001):
            raise ValueError('rect 需要归一化的 x,y,w,h；首层必须为全画布')
        if part.get('expression') not in (None,'smile','shy','angry','sad','surprised') or part.get('mode') not in (None,'normal','pad'):
            raise ValueError('未知的表情或姿势')
        if size and rect is None and dims != size:
            raise ValueError('所有图层必须使用同一画布尺寸')
        size = size or dims
        pivot=part.get('pivot',[.5,.42])
        if not isinstance(pivot,list) or len(pivot)!=2 or not all(isinstance(v,(int,float)) and 0<=v<=1 for v in pivot):
            raise ValueError('pivot 需要两个 0 到 1 的坐标')
        part['src'] = f'assets-rebuilt/{i}.png'
        shutil.copyfile(src,dest/part['src'])
    config=dict(name=args.name,width=size[0],height=size[1],parts=parts)
    (dest/'avatar.js').write_text('window.AVATAR='+json.dumps(config)+';',encoding='utf-8')
    for name,url,digest in FILES:
        target=dest/name
        target.parent.mkdir(exist_ok=True)
        cached=args.cache/name if args.cache else None
        if cached and cached.is_file():
            shutil.copyfile(cached,target)
        else:
            with urllib.request.urlopen(url,timeout=90) as source,target.open('wb') as out:
                shutil.copyfileobj(source,out)
        if hashlib.sha256(target.read_bytes()).hexdigest()!=digest:
            raise ValueError('校验失败：'+name)
    with tarfile.open(dest/'vision.tgz') as archive:
        for m in archive:
            p=Path(m.name)
            if m.isfile() and (m.name=='package/vision_bundle.mjs' or p.parent.as_posix()=='package/wasm' or m.name=='package/LICENSE'):
                out=dest/p
                out.parent.mkdir(exist_ok=True)
                with out.open('wb') as handle:
                    shutil.copyfileobj(archive.extractfile(m),handle)
    (dest/'vision.tgz').unlink()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--name',default='我的角色')
    parser.add_argument('--cache',type=Path)
    group=parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--png',type=Path)
    group.add_argument('--layers',type=Path)
    args=parser.parse_args()
    if args.out.exists():
        parser.error('输出目录已存在，请使用新的目录')
    args.out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.out.parent) as temp:
        project=Path(temp)/'studio'
        build(args,project)
        project.rename(args.out)
    print('Project:',args.out.resolve(),'| Start: node server.cjs')
