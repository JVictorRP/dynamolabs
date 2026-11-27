# Arquivos oficiais da marca (alta resolução)

Os PNGs desta pasta são os originais. O site serve versões menores, com o mesmo nome, em `public/brand/`: o símbolo aparece a 36 px e o logo do rodapé a 160 px, então 320 px e 480 px de largura já cobrem telas de 3x e pesam ~85% menos (o símbolo claro caía de 84 KB para 14 KB).

Para gerar de novo depois de trocar um original (Python com Pillow):

```python
from PIL import Image
for nome, largura in [("dynamo-simbolo-claro", 320), ("dynamo-simbolo-grafite", 320), ("dynamo-lockup-claro", 480)]:
    im = Image.open(f"design/brand/{nome}.png").convert("RGBA")
    im.resize((largura, round(im.height * largura / im.width)), Image.LANCZOS).save(f"public/brand/{nome}.png", optimize=True)
```

`dynamo-lockup-grafite.png` fica inteiro em `public/brand/`: só o JSON-LD o usa (logo da organização), e nenhuma página o carrega.
