import os, zipfile, xml.etree.ElementTree as ET
DIR = r"C:\Users\Admin\Desktop\conserige"
OUT = os.path.join(DIR, "_extracted")
os.makedirs(OUT, exist_ok=True)
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
for name in sorted(os.listdir(DIR)):
    if not name.lower().endswith(".docx"):
        continue
    path = os.path.join(DIR, name)
    try:
        with zipfile.ZipFile(path) as z:
            data = z.read("word/document.xml")
        root = ET.fromstring(data)
        lines = []
        for p in root.iter(W + "p"):
            parts = []
            for node in p.iter():
                tag = node.tag
                if tag == W + "t" and node.text:
                    parts.append(node.text)
                elif tag == W + "tab":
                    parts.append("\t")
                elif tag == W + "br":
                    parts.append("\n")
            lines.append("".join(parts))
        out_path = os.path.join(OUT, os.path.splitext(name)[0] + ".txt")
        with open(out_path, "w", encoding="utf-8") as g:
            g.write("\n".join(lines))
        print("OK", name, "->", out_path, "paragraphs:", len(lines))
    except Exception as e:
        print("ERR", name, ":", e)