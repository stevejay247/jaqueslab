"""Build llms.txt from published HTML. Run from the repository root."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
import re
import xml.etree.ElementTree as ET

ROOT = Path('.')
SITE = 'JaquesLab'
BASE = 'https://jaqueslab.uk/'
WHIMSY = SITE == 'WhimsyTrip'


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.in_title = False
        self.title = self.description = self.canonical = ''
        self.ignore = False
        self.links = []
        self.feed(path.read_text(encoding='utf-8'))
        self.close()

    def handle_starttag(self, tag, attrs):
        a = {k: v or '' for k, v in attrs}
        if tag == 'title':
            self.in_title = True
        if tag == 'meta':
            name = a.get('name', '').lower()
            value = a.get('content', '')
            if name == 'description':
                self.description = value
            if name in ('robots', 'googlebot') and re.search(r'\b(noindex|none)\b', value, re.I):
                self.ignore = True
            if a.get('http-equiv', '').lower() == 'refresh':
                self.ignore = True
        if tag == 'link' and 'canonical' in a.get('rel', '').lower().split():
            self.canonical = a.get('href', '')
        if tag == 'a' and a.get('href'):
            self.links.append(a['href'])

    def handle_data(self, text):
        if self.in_title:
            self.title += text

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False


def clean(value):
    return ' '.join(value.split()).replace('[', '［').replace(']', '］')


def section(route):
    if route == '/' or route == '/app-guides/':
        return 'Start here'
    if 'privacy' in route or route == '/contact':
        return 'Contact and privacy'
    if route.startswith('/news/'):
        return 'News'
    if route.startswith('/guides/'):
        return 'Guides'
    if route.startswith('/disney-world-planning-guide/') or route == '/recommendations':
        return 'Holiday planning'
    if 'calculator' in route or route.startswith('/tools/') or route == '/annual-leave-maximiser/':
        return 'Free tools'
    return 'More pages' if WHIMSY else 'Apps and support'


def generate():
    sitemap = [el.text for el in ET.parse('sitemap.xml').iterfind('.//{*}loc')]
    pages = {}
    stores = {}
    for path in sorted(ROOT.rglob('*.html')):
        if path.name in ('404.html', '500.html') or any(
                part.startswith(('.', '_')) or part in ('node_modules', 'drafts') for part in path.parts):
            continue
        route = '/' + path.as_posix()[:-10] if path.name == 'index.html' else '/' + path.with_suffix('').as_posix()
        url = urljoin(BASE, route)
        page = Page(path)
        if page.ignore or not page.title or (page.canonical and urljoin(url, page.canonical) != url):
            continue
        pages[url] = page
    # Include only pages listed in the sitemap or reachable by public links.
    order = list(dict.fromkeys([BASE] + [u for u in sitemap if u in pages]))
    for url in order:
        for href in pages[url].links:
            link = urlsplit(urljoin(url, href))
            dest = link._replace(query='', fragment='').geturl()
            if link.hostname == 'apps.apple.com' and re.search(r'/id\d+$', link.path):
                if (WHIMSY and url == BASE) or (not WHIMSY and section(urlsplit(url).path) == 'Apps and support'):
                    name = SITE if WHIMSY else re.split(r' [–|]| support$', pages[url].title.split(' | ')[0])[0]
                    if WHIMSY and '/gb/app/' not in dest:
                        stores.setdefault(name, 'https://apps.apple.com/gb/app/whimsytrip/' + link.path.split('/')[-1])
                    elif '/gb/app/' in dest:
                        stores[clean(name)] = dest
            if dest.endswith('.html'):
                dest = dest[:-10] if dest.endswith('/index.html') else dest[:-5]
            if dest not in pages:
                dest = dest.rstrip('/') + '/'
            if dest in pages and dest not in order:
                order.append(dest)
    groups = {}
    for url in order:
        page = pages[url]
        route = urlsplit(url).path
        title = clean(page.title.split(' | ')[0])
        desc = clean(page.description)
        if route == '/useyear/' and not desc:
            desc = 'Track Disney Vacation Club points on iPhone and iPad. Includes contract setup and banking guidance.'
        if route in ('/guides/', '/') and not WHIMSY:
            desc = ''
        entry = f'- [{title}]({url})' + (f' {desc}' if desc else '')
        groups.setdefault(section(route), []).append(entry)
    if WHIMSY:
        summary = 'WhimsyTrip is an independent iPhone and iPad app for planning Walt Disney World, Orlando, and Disneyland Paris holidays.'
        facts = ['Families can organise park days, rides, shows, dining, hotels, booking windows, packing, and budgets. The app also covers hotels around Val d’Europe.',
                 'WhimsyTrip is independent of The Walt Disney Company.']
        home = (ROOT / 'index.html').read_text(encoding='utf-8')
        if '14 months' in home and '£9.99' in home and 'without buying' in home:
            facts.append('One eligible holiday is free if it starts within 14 months of creating the first trip. The optional UK lifetime unlock costs £9.99. Invited collaborators can help plan a shared trip without buying the app.')
    else:
        summary = 'JaquesLab publishes independent apps, free web calculators, and practical guides for everyday tasks.'
        facts = ['The calculators run in the browser. NightRate helps you work out a delay setting. You set the timer on your appliance yourself.']
    lines = ['# ' + SITE, '', '> ' + summary]
    for fact in facts:
        lines.extend(['', fact])
    if stores:
        groups['UK App Store'] = [f'- [{name}]({url})' for name, url in sorted(stores.items())]
    for label in ('Start here', 'Apps and support', 'Free tools', 'Guides', 'Holiday planning', 'News', 'More pages', 'UK App Store', 'Contact and privacy'):
        if label in groups:
            lines.extend(['', '## ' + label, '', *groups[label]])
    if len(order) < 2:
        raise ValueError('No linked pages found')
    return '\n'.join(lines) + '\n'


if __name__ == '__main__':
    Path('llms.txt').write_text(generate(), encoding='utf-8')
