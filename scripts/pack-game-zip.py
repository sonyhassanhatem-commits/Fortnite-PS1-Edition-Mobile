import os
import shutil
import zipfile

def pack_game_zip():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    public_dir = os.path.join(base_dir, 'public')
    dist_dir = os.path.join(base_dir, 'dist')
    os.makedirs(public_dir, exist_ok=True)

    out_public = os.path.join(public_dir, 'fortnite-ps1-game.zip')
    out_public_tmp = out_public + '.tmp'
    out_root = os.path.join(base_dir, 'fortnite-ps1-game.zip')
    out_dist = os.path.join(dist_dir, 'fortnite-ps1-game.zip')

    exclude_dirs = {
        'node_modules',
        '.git',
        '.playwright-cli',
        'dist',
        '.cache',
        '.aistudio',
        '__pycache__',
        '.system_generated',
        '.tempmediaStorage',
    }

    # Unused reference screenshots saved in public/assets/aistudio aren't loaded by the game
    exclude_rel_prefixes = (
        os.path.join('public', 'assets', 'aistudio'),
    )

    exclude_extensions = {
        '.zip',
        '.tmp',
        '.pyc',
        '.log',
    }

    files_added = []

    with zipfile.ZipFile(
        out_public_tmp,
        'w',
        compression=zipfile.ZIP_DEFLATED,
        compresslevel=6,
        allowZip64=False,
    ) as zipf:
        for root, dirs, files in os.walk(base_dir):
            dirs[:] = sorted(d for d in dirs if d not in exclude_dirs and not d.startswith('.'))

            rel_root = os.path.relpath(root, base_dir)
            if any(rel_root == p or rel_root.startswith(p + os.sep) for p in exclude_rel_prefixes):
                dirs[:] = []
                continue

            for f in sorted(files):
                ext = os.path.splitext(f)[1].lower()
                if ext in exclude_extensions or f.startswith('.'):
                    continue

                full_path = os.path.join(root, f)
                rel_path = os.path.relpath(full_path, base_dir)
                arc_name = rel_path.replace(os.sep, '/')

                zipf.write(full_path, arc_name)
                files_added.append(arc_name)

    # Verify archive integrity before moving into place
    with zipfile.ZipFile(out_public_tmp, 'r') as verify_zip:
        bad_member = verify_zip.testzip()
        if bad_member is not None:
            os.remove(out_public_tmp)
            raise RuntimeError(f'Archive integrity check failed on {bad_member}')

    os.replace(out_public_tmp, out_public)
    shutil.copy2(out_public, out_root)
    if os.path.isdir(dist_dir):
        shutil.copy2(out_public, out_dist)

    size_bytes = os.path.getsize(out_public)
    size_mb = size_bytes / (1024 * 1024)
    print(f'Successfully packed & verified {len(files_added)} game files ({size_mb:.2f} MB / {size_bytes} bytes).')
    print(f'Output files:')
    print(f'  - {out_public}')
    print(f'  - {out_root}')
    if os.path.isdir(dist_dir):
        print(f'  - {out_dist}')

if __name__ == '__main__':
    pack_game_zip()
