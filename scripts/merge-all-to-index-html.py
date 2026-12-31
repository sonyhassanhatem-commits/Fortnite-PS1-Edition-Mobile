import glob
import os
import re
import subprocess
import sys

def build_single_file():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    
    # 1. Run vite build to get fresh production bundle of all components and styles
    print("Step 1: Running vite build...")
    res = subprocess.run(["npx", "vite", "build"], cwd=base_dir, capture_output=True, text=True)
    if res.returncode != 0:
        print("Vite build failed:", res.stderr)
        sys.exit(1)
    print("Vite build succeeded.")

    # 2. Locate generated dist/index.html and dist/assets/
    dist_html_path = os.path.join(base_dir, 'dist', 'index.html')
    if not os.path.exists(dist_html_path):
        print("dist/index.html not found!")
        sys.exit(1)
        
    with open(dist_html_path, 'r', encoding='utf-8') as f:
        dist_html = f.read()

    # Extract CSS from dist/index.html or dist/assets/*.css
    css_content = ""
    style_matches = re.findall(r'<style>(.*?)</style>', dist_html, re.DOTALL)
    if style_matches:
        css_content = "\n".join(style_matches)
    else:
        css_files = glob.glob(os.path.join(base_dir, 'dist', 'assets', '*.css'))
        if css_files:
            with open(css_files[0], 'r', encoding='utf-8') as f:
                css_content = f.read()

    # Extract JS bundle from dist/assets/*.js
    js_files = glob.glob(os.path.join(base_dir, 'dist', 'assets', '*.js'))
    if not js_files:
        print("No JS files found in dist/assets/!")
        sys.exit(1)
    
    js_file = js_files[0]
    print(f"Reading JS bundle from {os.path.basename(js_file)}...")
    with open(js_file, 'r', encoding='utf-8') as f:
        js_content = f.read()

    # Safely escape string occurrences that would confuse HTML parsers
    safe_js = js_content.replace('</script', '<\\/script').replace('<!--', '<\\!--')

    # Construct the single self-contained HTML file
    single_html = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>FORTNITE: PlayStation 1 Edition</title>
    <meta name="description" content="A faithful 1999 PlayStation 1 reimagining of Fortnite Battle Royale with low-poly 3D graphics, classic island POIs, building, harvesting, AI opponents, and a shrinking storm." />
    <meta property="og:title" content="FORTNITE: PlayStation 1 Edition" />
    <meta property="og:description" content="A faithful 1999 PlayStation 1 reimagining of Fortnite Battle Royale with low-poly 3D graphics, classic island POIs, building, harvesting, AI opponents, and a shrinking storm." />
    <meta property="og:type" content="website" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,700;0,800;1,700;1,800;1,900&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
      rel="stylesheet"
    />
    <!-- Standard external Three.js CDN script tag -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
    <style>
{css_content}
    </style>
  </head>
  <body class="bg-black text-white overflow-hidden select-none" data-state="title">
    <div id="root"></div>
    <script type="module">
{safe_js}
    </script>
  </body>
</html>
"""

    targets = [
        os.path.join(base_dir, 'dist', 'index.html'),
        os.path.join(base_dir, 'public', 'standalone-game.html'),
    ]

    for target in targets:
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, 'w', encoding='utf-8') as f:
            f.write(single_html)
        print(f"Successfully created: {target} ({len(single_html) / 1024 / 1024:.2f} MB)")

    # Also repack the zip with the latest files
    import shutil
    zip_py = os.path.join(base_dir, 'scripts', 'pack-game-zip.py')
    if os.path.exists(zip_py):
        subprocess.run([sys.executable, zip_py], cwd=base_dir)

if __name__ == '__main__':
    build_single_file()
