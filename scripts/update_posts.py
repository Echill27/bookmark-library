"""북마크 docx를 읽어 data/posts.json을 만든다.

사용법:  python3 scripts/update_posts.py source/북마크.docx
- 새 docx를 source/ 에 넣고 실행하면 전체를 다시 분류한다.
- 등급을 손으로 바꾸려면 data/overrides.json 에 {"번호": "A|B|C"} 를 적는다.
"""
import sys, re, json, os
from collections import Counter
import docx
from docx.oxml.ns import qn

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
path = sys.argv[1]
d = docx.Document(path)
rels = d.part.rels

CATS = ["AI 에이전트·스킬·개발 도구", "이미지 생성·프롬프트", "AI 영상·3D 제작", "로컬 LLM·모델 실행",
        "웹·앱·UI/UX 디자인", "AI 활용법·모델 소식", "취업·이직·커리어", "블로그·콘텐츠 수익화",
        "창작·글쓰기·팬덤·일상", "부업·재테크·생활"]

def para_parts(p):
    text, links = [], []
    for el in p._p.iterchildren():
        if el.tag == qn('w:hyperlink'):
            rid = el.get(qn('r:id'))
            t = ''.join(x.text or '' for x in el.iter(qn('w:t')))
            url = rels[rid].target_ref if rid in rels else None
            links.append((t, url))
            text.append(t)
        elif el.tag == qn('w:r'):
            text.append(''.join(x.text or '' for x in el.iter(qn('w:t'))))
    return ''.join(text), links

items, cat, started, cur = [], None, False, None
head = re.compile(r'^(\d{4}) (@.+?) ·\s*(\d{4}-\d{2}-\d{2})?(?: · \[([^\]]+)\])?\s+(.*)$', re.S)
for p in d.paragraphs:
    t, links = para_parts(p)
    s = t.strip()
    if s == '4부 · 카테고리별 전체 목록':
        started = True; continue
    if not started: continue
    m = re.match(r'^(.+?)\s+(\d+)개$', s)
    if m and m.group(1) in CATS:
        cat = m.group(1); continue
    m = head.match(s)
    if m:
        cur = dict(no=int(m.group(1)), author=m.group(2), date=m.group(3), lang=m.group(4) or '한국어',
                   text=m.group(5).strip(), category=cat, x_url=None, links=[], tool=None, tool_note=None)
        items.append(cur); continue
    if cur is None: continue
    if links:
        for lt, url in links:
            if lt.strip() == 'X 원문': cur['x_url'] = url
            else: cur['links'].append({'label': lt.strip(), 'url': url})
        continue
    if s.startswith('▶'):
        a, _, b = s[1:].partition(' — ')
        cur['tool'] = a.strip(); cur['tool_note'] = b.strip()


# ---- 분류 ----

def has(t, pats):
    return [p for p in pats if re.search(p, t, re.I)]

SKILL = [r'스킬', r'(?<![a-z])skills?(?![a-z])', r'SKILL\.md', r'スキル', r'技能', r'CLAUDE\.md', r'AGENTS\.md', r'슬래시 ?명령', r'플러그인', r'plugin']
PROMPT = [r'프롬프?트', r'프롬', r'prompt', r'プロンプト', r'提示词', r'指令', r'지침', r'시스템 ?프롬', r'GPTs', r'custom gpt', r'맞춤 ?GPT', r'커스텀 ?인스트럭션', r'메타 ?프롬']
AI_TOOL = [r'\bAI\b', r'AI', r'생성형', r'LLM', r'nano ?banana|나노 ?바나나', r'midjourney|미드저니', r'seedance|kling|veo|sora|higgsfield', r'모델', r'figma|피그마', r'클로드', r'claude', r'codex', r'코덱스', r'chatgpt', r'\bgpt', r'제미나이', r'gemini', r'cursor', r'커서', r'MCP', r'에이전트', r'agent', r'hermes', r'헤르메스', r'안티그래비티', r'antigravity', r'바이브 ?코딩', r'오푸스|opus', r'토큰', r'grok', r'muse', r'notebooklm', r'perplexity', r'자동화']
PTECH = [r'と言う', r'指示', r'让AI', r'告诉AI', r'AI한테', r'AI에게', r'한마디', r'한 ?줄만', r'붙여넣', r'복붙', r'시키(면|기|는)', r'말하면', r'입력하면', r'명령어', r'구도', r'역분석']
GITHUB = [r'github', r'깃허브', r'오픈소스', r'open.?source', r'repo', r'레포']
SKIP = [r'삭제되었거나 열람할 수 없는', r'무검열', r'uncensored', r'검열 없는', r'스트레칭', r'레시피', r'건보료', r'월급', r'적금', r'주식', r'코인', r'부동산', r'갈매기살']

TAGS = {
    'Claude Code': [r'클로드 ?코드', r'claude ?code'],
    'Claude': [r'클로드', r'claude'],
    'Codex': [r'codex', r'코덱스'],
    'ChatGPT': [r'chatgpt', r'챗지피티', r'\bgpt'],
    'Gemini': [r'gemini', r'제미나이', r'나노 ?바나나', r'nano ?banana'],
    'MCP': [r'\bMCP\b'],
    '스킬': SKILL,
    '프롬프트': PROMPT,
    '에이전트': [r'에이전트', r'agent', r'hermes', r'헤르메스', r'openclaw'],
    '자동화': [r'자동화', r'automation', r'n8n', r'워크플로'],
    'GitHub': GITHUB,
    '이미지 생성': [r'이미지', r'image', r'midjourney', r'미드저니', r'画像', r'图片', r'사진'],
    '영상': [r'영상', r'video', r'동영상', r'seedance', r'kling', r'veo', r'動画', r'视频', r'유튜브'],
    '3D': [r'3d', r'blender', r'블렌더'],
    '디자인·UI': [r'디자인', r'design', r'\bui\b', r'ux', r'figma', r'피그마', r'폰트', r'타이포', r'레이아웃', r'랜딩'],
    '글쓰기': [r'글쓰기', r'소설', r'문체', r'AI ?티', r'AI ?맛', r'윤문', r'카피', r'원고'],
    '마케팅': [r'마케팅', r'광고', r'상세페이지', r'카드뉴스', r'브랜드', r'쿠팡', r'스마트스토어'],
    '블로그·SNS': [r'블로그', r'인스타', r'스레드', r'트위터', r'SNS', r'네이버'],
    '취업': [r'이력서', r'자소서', r'면접', r'취업', r'이직', r'채용', r'경력', r'\bCV\b'],
    '로컬 LLM': [r'로컬', r'local', r'ollama', r'gguf', r'hugging ?face', r'허깅'],
    '토큰 절약': [r'토큰', r'사용량', r'token'],
    '문서·PPT': [r'ppt', r'파워포인트', r'슬라이드', r'pdf', r'문서', r'노션', r'notion'],
}

def classify(i):
    t = i['text'] + ' ' + ' '.join(l['label'] for l in i['links'])
    if has(t, SKIP[:1]):
        return 'C', '삭제되었거나 볼 수 없는 게시물', []
    sk, pr, ai, gh, sp = has(t, SKILL), has(t, PROMPT), has(t, AI_TOOL), has(t, GITHUB), has(t, SKIP)
    tags = [k for k, v in TAGS.items() if has(t, v)]
    if 'Claude Code' in tags and 'Claude' in tags: tags.remove('Claude')
    if sp and not (sk or pr):
        return 'C', '관심 분야(AI 스킬·프롬프트)와 무관하거나 무검열 모델 화제성 글', tags
    pt = has(t, PTECH) if has(t, [r'AI', r'클로드', r'claude', r'gpt', r'제미나이', r'gemini', r'muse', r'grok', r'이미지', r'영상']) else []
    if i['tool'] or sk or pr or pt:
        why = []
        if i['tool']: why.append(f"{i['tool']}에 바로 넣어 쓰는 자료")
        if sk: why.append('스킬 자체를 다룸')
        if pr: why.append('프롬프트·지침 원문/작성법 포함')
        elif pt: why.append('AI에게 지시하는 요령(프롬프트 기법)')
        return 'A', ' · '.join(why), tags
    if ai or gh:
        return 'B', 'AI 도구·오픈소스 소식. 스킬·프롬프트 원문은 없지만 활용 참고용', tags
    return 'C', '관심 분야(AI 스킬·프롬프트)와 거리가 있는 일반 정보', tags


overrides = {}
op = os.path.join(ROOT, 'data', 'overrides.json')
if os.path.exists(op):
    overrides = {int(k): v for k, v in json.load(open(op, encoding='utf-8')).items()}

posts = []
for i in items:
    tier, reason, tags = classify(i)
    if i['no'] in overrides:
        tier, reason = overrides[i['no']], '직접 지정한 등급'
    posts.append({
        'no': i['no'], 'tier': tier, 'reason': reason, 'tags': tags,
        'category': i['category'], 'author': i['author'], 'date': i['date'], 'lang': i['lang'],
        'text': i['text'], 'x': i['x_url'], 'links': i['links'],
        'tool': i['tool'], 'toolNote': i['tool_note'],
    })
posts.sort(key=lambda x: (x['date'] or '0000', x['no']), reverse=True)
with open(os.path.join(ROOT, 'data', 'posts.json'), 'w', encoding='utf-8') as f:
    json.dump(posts, f, ensure_ascii=False, separators=(',', ':'))
import datetime
m = re.search(r'(\d{4}-\d{2}-\d{2})', os.path.basename(path))
updated = m.group(1) if m else datetime.date.today().isoformat()
with open(os.path.join(ROOT, 'data', 'meta.json'), 'w', encoding='utf-8') as f:
    json.dump({'updated': updated, 'total': len(posts)}, f, ensure_ascii=False)
print(len(posts), '개 저장 /', Counter(p['tier'] for p in posts))
