"""Package only the public frontend. No network requests."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root=Path(__file__).resolve().parent

def build():
    with ZipFile(root/'kamufind-pages.zip','w',compression=ZIP_DEFLATED) as output:
        for name in ['index.html','app.js','city.svg','map.js','map-LICENSE.txt','data.js','.nojekyll']:
            output.write(root/name,name)
        for logo in (root/'logos').glob('*.png'):
            output.write(logo,'logos/'+logo.name)

if __name__=='__main__':
    build()
