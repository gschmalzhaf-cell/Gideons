#!/usr/bin/env python3
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys

import urllib.error
import urllib.request

import yaml

DATA_FILE = "_data/projects.yml"
USER = os.environ.get("GITHUB_USER", "gschmalzhaf-cell")
EXCLUDE = {r.strip().lower() for r in os.environ.get("EXCLUDE_REPOS", "Gideons").split(",") if r.strip()}
API_BASE = "https://api.github.com"

NAME_MAP = {
    "gideon-s-b-cherwelt": "Gideon's Bücherwelt",
    "gideon-s-bersetzer": "Gideon's Übersetzer",
    "autodoc": "Gideon's Notizen",
    "gideon-s-notizen": "Gideon's Notizen",
    "planzenr-mer": "Gideon's RömerPlant",
    "einkaufsliste": "Gideon's Einkaufsliste",
    "putzplan": "Gideon's Putzplan",
    "lieder-editor": "Gideon's Lieder-Editor",
    "autorenwerkstatt": "Gideon's Autorenwerkstatt",
    "gideon-s-stammbaum": "Gideon's Stammbaum",
    "ae2-resource-packs-for-minecraft": "Gideon's Sylvan AE2",
}

SLUG_MAP = {
    "gideon-s-b-cherwelt": "buecherwelt",
    "gideon-s-bersetzer": "uebersetzer",
    "autodoc": "notizen",
    "gideon-s-notizen": "notizen",
    "planzenr-mer": "roemerplant",
    "einkaufsliste": "einkaufsliste",
    "putzplan": "putzplan",
    "lieder-editor": "lieder-editor",
    "autorenwerkstatt": "autorenwerkstatt",
    "gideon-s-stammbaum": "stammbaum",
    "ae2-resource-packs-for-minecraft": "sylvan-ae2",
}

ICON_MAP = {
    "gideon-s-b-cherwelt": "📚",
    "gideon-s-bersetzer": "🌐",
    "autodoc": "📝",
    "gideon-s-notizen": "📝",
    "planzenr-mer": "🌿",
    "einkaufsliste": "🛒",
    "putzplan": "🧹",
    "lieder-editor": "🎵",
    "autorenwerkstatt": "✍️",
    "gideon-s-stammbaum": "🌳",
    "ae2-resource-packs-for-minecraft": "⛏️",
}

_GH_AVAILABLE = None


def _urllib_json(path):
    url = "%s/%s" % (API_BASE, path.lstrip("/"))
    headers = {
        "User-Agent": "Gideons-Update-Projects",
        "Accept": "application/vnd.github+json",
    }
    token = os.environ.get("GH_TOKEN") or os.environ.get("GITHUB_TOKEN")
    if token:
        headers["Authorization"] = "Bearer %s" % token
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code != 404:
            print("! GitHub API HTTP %d fuer %s" % (exc.code, path), file=sys.stderr)
        return None
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        print("! GitHub API Fehler fuer %s: %s" % (path, exc), file=sys.stderr)
        return None


def gh_json(path):
    global _GH_AVAILABLE
    if _GH_AVAILABLE is not False:
        try:
            res = subprocess.run(
                ["gh", "api", path, "--jq", "."],
                capture_output=True,
                text=True,
            )
            if res.returncode == 0 and res.stdout.strip():
                _GH_AVAILABLE = True
                return json.loads(res.stdout)
            stderr = (res.stderr or "").lower()
            if "auth login" in stderr or "not logged" in stderr or "gh_token" in stderr:
                _GH_AVAILABLE = False
            elif "http 404" in stderr or "not found" in stderr:
                return None
            else:
                _GH_AVAILABLE = False
        except (FileNotFoundError, OSError, json.JSONDecodeError):
            _GH_AVAILABLE = False
    return _urllib_json(path)


def list_public_repos():
    repos = []
    page = 1
    while True:
        batch = gh_json("users/%s/repos?per_page=100&page=%d&sort=created" % (USER, page))
        if not batch:
            break
        repos.extend(batch)
        if len(batch) < 100:
            break
        page += 1
    return repos


def fetch_latest_release(repo_url):
    match = re.match(r"https?://github\.com/([^/]+/[^/]+?)(?:\.git)?/?$", str(repo_url).strip())
    if not match:
        return None
    owner_repo = match.group(1)
    rel = gh_json("repos/%s/releases/latest" % owner_repo)
    if not rel or not rel.get("tag_name"):
        return None

    assets = rel.get("assets") or []
    download_url = ""
    download_label = "Download"
    for ext, label in (
        (".apk", "APK laden"),
        (".exe", "Windows-Installer"),
        (".dmg", "macOS laden"),
        (".appimage", "Linux laden"),
    ):
        for asset in assets:
            name = (asset.get("name") or "").lower()
            if name.endswith(ext):
                download_url = asset.get("browser_download_url") or ""
                download_label = label
                break
        if download_url:
            break

    published = (rel.get("published_at") or "")[:10]
    return {
        "release_version": rel.get("tag_name") or "",
        "release_date": published,
        "release_url": rel.get("html_url") or "",
        "download_url": download_url,
        "download_label": download_label if download_url else "",
    }


def prettify(name):
    base = re.sub(r"(?i)^gideon-s-", "", name)
    words = [w for w in re.split(r"[-_]+", base) if w]
    return " ".join(w[:1].upper() + w[1:] for w in words)


def slugify(name):
    key = name.lower()
    if key in SLUG_MAP:
        return SLUG_MAP[key]
    return re.sub(r"[^a-z0-9]+", "-", key).strip("-") or "projekt"


def infer_platform(language):
    lang = (language or "").lower()
    if lang == "kotlin":
        return ("Android", "android")
    return ("Desktop", "desktop")


def ensure_detail_page(slug, dry_run):
    page_path = pathlib.Path("projekte") / slug / "index.html"
    if page_path.exists():
        return False
    if dry_run:
        print("[dry-run] wuerde Detailseite anlegen: %s" % page_path)
        return True
    page_path.parent.mkdir(parents=True, exist_ok=True)
    page_path.write_text("---\nlayout: project\nslug: %s\n---\n" % slug, encoding="utf-8")
    print("+ Detailseite angelegt: %s" % page_path)
    return True


def prune_deleted_repos(projects, repos, dry_run):
    """Entfernt Eintraege, deren Repo nicht mehr oeffentlich existiert (geloescht/privat)."""
    public_urls = set()
    for repo in repos:
        url = (repo.get("html_url") or "").rstrip("/").lower()
        if url:
            public_urls.add(url)
    kept = []
    removed = False
    for p in projects:
        url = str(p.get("repo", "")).rstrip("/").lower()
        if url and url not in public_urls:
            slug = p.get("slug", "")
            print("- ENTFERNT (Repo nicht mehr oeffentlich): %s (%s)" % (p.get("name"), url))
            if not dry_run and slug:
                for d in (pathlib.Path("projekte") / slug, pathlib.Path("assets/icons") / slug):
                    if d.is_dir():
                        shutil.rmtree(d)
                        print("  x entfernt: %s" % d)
                img_dir = pathlib.Path("assets/img/projects")
                if img_dir.is_dir():
                    for img in img_dir.glob(slug + ".*"):
                        img.unlink()
                        print("  x entfernt: %s" % img)
            removed = True
            continue
        kept.append(p)
    return kept, removed


def main():
    dry_run = "--dry-run" in sys.argv
    with open(DATA_FILE, encoding="utf-8") as fh:
        projects = yaml.safe_load(fh) or []

    repos = list_public_repos()
    projects, pruned = prune_deleted_repos(projects, repos, dry_run)

    known = {str(p.get("repo", "")).rstrip("/").lower() for p in projects}

    changed = pruned
    new_entries = []
    for repo in repos:
        name = repo.get("name", "")
        if name.lower() in EXCLUDE or repo.get("archived"):
            continue
        url = (repo.get("html_url") or "").rstrip("/").lower()
        if not url or url in known:
            continue
        key = name.lower()
        description = repo.get("description") or "Beschreibung folgt – siehe Repository."
        platform, platform_group = infer_platform(repo.get("language"))
        slug = slugify(name)
        new_entries.append({
            "name": NAME_MAP.get(key, "Gideon's " + prettify(name)),
            "icon": ICON_MAP.get(key, "🚀"),
            "slug": slug,
            "app_icon": "",
            "image": "/assets/img/projects/%s.jpg" % slug,
            "tagline": "",
            "platform": platform,
            "platform_group": platform_group,
            "category": "Werkzeuge",
            "privacy": "Lokal & Open Source",
            "description": description,
            "long_description": description,
            "features": [],
            "language": repo.get("language") or "—",
            "repo": repo.get("html_url", ""),
            "website": repo.get("homepage") or "",
        })

    for entry in new_entries:
        print("+ %s (%s)" % (entry["name"], entry["repo"]))
        ensure_detail_page(entry["slug"], dry_run)
        changed = True

    projects.extend(new_entries)

    for project in projects:
        rel_info = fetch_latest_release(project.get("repo", ""))
        if not rel_info:
            continue
        for field, val in rel_info.items():
            if project.get(field) != val:
                print("~ %s: %s -> %s" % (project.get("name"), field, val))
                project[field] = val
                changed = True

    if not changed:
        print("Keine Aenderungen gefunden – %s bleibt unveraendert." % DATA_FILE)
        return
    if dry_run:
        print("[dry-run] keine Datei geschrieben.")
        return
    with open(DATA_FILE, "w", encoding="utf-8") as fh:
        yaml.safe_dump(projects, fh, allow_unicode=True, sort_keys=False, width=120)
    print("Aktualisierung in %s gespeichert." % DATA_FILE)


if __name__ == "__main__":
    main()
