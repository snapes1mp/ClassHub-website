const STORAGE_KEY = 'classHubPosts_v1';

function initShared() {
  if (!localStorage.getItem(STORAGE_KEY)) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
  }
}
function loadPosts() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}
function savePosts(posts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts));
}
function makeId() {
  return 'p' + Date.now() + Math.floor(Math.random() * 1000);
}
function nowString() {
  return new Date().toLocaleString();
}

function renderFeed(type = 'all', containerId = 'postsContainer') {
  const container = document.getElementById(containerId);
  if (!container) return;
  const q = (document.getElementById('globalSearch') || { value: '' }).value.toLowerCase();
  const posts = loadPosts().slice().reverse().filter(p => (type === 'all' || p.type === type));
  container.innerHTML = '';
  if (posts.length === 0) {
    container.innerHTML = '<p class="muted">No posts yet.</p>';
    return;
  }
  posts.forEach(p => {
    if (!matchesQuery(p, q)) return;
    container.appendChild(renderPostElement(p, type, containerId));
  });
}

function matchesQuery(p, q) {
  if (!q) return true;
  const fields = [p.content, p.author, p.date, p.subject, p.type].filter(Boolean).join(' ').toLowerCase();
  return fields.includes(q);
}

function renderPostElement(p, currentType = 'all', containerId = 'postsContainer') {
  const el = document.createElement('div');
  el.className = 'post';
  el.dataset.postId = p.id;

  const meta = document.createElement('div');
  meta.className = 'meta';
  meta.textContent = `${p.type.toUpperCase()} • ${p.author || 'Anonymous'} • ${p.date}`;
  el.appendChild(meta);

  if (p.subject) {
    const subj = document.createElement('div');
    subj.className = 'meta';
    subj.textContent = `Subject: ${p.subject}`;
    el.appendChild(subj);
  }

  const content = document.createElement('div');
  content.className = 'content';
  content.textContent = p.content;
  el.appendChild(content);

  if (p.attachments && p.attachments.length) {
    const att = document.createElement('div');
    att.className = 'attachments';
    p.attachments.forEach(a => {
      if (a.type && a.type.startsWith('image')) {
        const img = document.createElement('img');
        img.src = a.data;
        img.alt = a.name || '';
        att.appendChild(img);
      } else if (a.type && a.type.startsWith('video')) {
        const vid = document.createElement('video');
        vid.src = a.data;
        vid.controls = true;
        att.appendChild(vid);
      }
    });
    el.appendChild(att);
  }

  const actions = document.createElement('div');
  actions.style.marginTop = '8px';
  const del = document.createElement('button');
  del.className = 'btn';
  del.style.background = '#e04b4b';
  del.style.border = 'none';
  del.style.padding = '6px 10px';
  del.style.cursor = 'pointer';
  del.textContent = 'Delete';
  del.addEventListener('click', () => {
    // Confirm then delete
    if (!confirm('Delete this post? This cannot be undone.')) return;
    deletePostById(p.id);
    renderFeed(currentType, containerId);
  });
  actions.appendChild(del);
  el.appendChild(actions);

  return el;
}

function deletePostById(id) {
  const posts = loadPosts().filter(p => p.id !== id);
  savePosts(posts);
}

function readFilesAsData(fileList) {
  if (!fileList || fileList.length === 0) return Promise.resolve([]);
  const arr = Array.from(fileList).slice(0, 4); // limit to 4 files
  return Promise.all(arr.map(f => new Promise(res => {
    const reader = new FileReader();
    reader.onload = () => res({ name: f.name, type: f.type, data: reader.result });
    reader.readAsDataURL(f);
  })));
}

function setupQuickPost() {
  const form = document.getElementById('quickPostForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = document.getElementById('postText').value.trim();
    if (!content) return alert('Write something to post.');
    const role = document.getElementById('postRole')?.value || 'student';
    const type = document.getElementById('postType')?.value || 'note';
    const files = document.getElementById('postFiles')?.files;
    const attachments = await readFilesAsData(files);
    const post = {
      id: makeId(),
      type: type === 'general' ? 'note' : type,
      subject: type === 'note' ? 'general' : null,
      content,
      author: role === 'officer' ? 'Officer' : 'Student',
      date: nowString(),
      attachments
    };
    const posts = loadPosts();
    posts.push(post);
    savePosts(posts);
    form.reset();
    renderFeed('all');
  });
}

function setupForm(formId, type, subjectSelectId = null, fileInputId = null, authorInputId = null, onDone = null) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = form.querySelector('textarea')?.value.trim() || '';
    if (!content) return alert('Please write something.');
    const author = (authorInputId ? document.getElementById(authorInputId).value.trim() : '') || 'Anonymous';
    const subject = subjectSelectId ? document.getElementById(subjectSelectId).value : (type === 'note' ? 'general' : null);
    const files = fileInputId ? document.getElementById(fileInputId).files : null;
    const attachments = await readFilesAsData(files);
    const post = { id: makeId(), type, subject, content, author, date: nowString(), attachments };
    const posts = loadPosts();
    posts.push(post);
    savePosts(posts);
    form.reset();
    if (onDone) onDone();
    else renderFeed(type);
  });
}

function setupSearch(inputId, onChange) {
  const el = document.getElementById(inputId);
  if (!el) return;
  el.addEventListener('input', () => onChange());
}

function setCurrentSubject(s){ localStorage.setItem('classHubCurrentSubject', s); }
function getCurrentSubject(){ return localStorage.getItem('classHubCurrentSubject') || 'bio'; }

function populateSubjects(subjects){
  const sel = document.getElementById('noteSubject');
  const list = document.getElementById('subjectList');
  if(sel) sel.innerHTML = subjects.map(s => `<option value="${s}">${s.toUpperCase()}</option>`).join('');
  if(list) list.innerHTML = subjects.map((s,i) => `<li data-sub="${s}" class="${i===0?'active':''}">${s.toUpperCase()}</li>`).join('');
  setCurrentSubject(subjects[0]);
}

function setupSubjectClicks(subjects, onClick){
  const list = document.getElementById('subjectList');
  if(!list) return;
  list.addEventListener('click', (e) => {
    const li = e.target.closest('li');
    if(!li) return;
    Array.from(list.children).forEach(c => c.classList.remove('active'));
    li.classList.add('active');
    const subj = li.dataset.sub;
    if(document.getElementById('noteSubject')) document.getElementById('noteSubject').value = subj;
    setCurrentSubject(subj);
    onClick(subj);
  });
}

function renderNotesBySubject(subject){
  setCurrentSubject(subject);
  const container = document.getElementById('notesContainer');
  if(!container) return;
  const q = (document.getElementById('notesSearch') || {value:''}).value.toLowerCase();
  const posts = loadPosts().slice().reverse().filter(p => p.type==='note' && p.subject===subject);
  container.innerHTML = `<h3>Notes for ${subject.toUpperCase()}</h3>`;
  if(posts.length===0){ container.innerHTML += '<p class="muted">No notes yet for this subject.</p>'; return; }
  posts.forEach(p => {
    if(q && !([p.content, p.author, p.date, p.subject, p.type].filter(Boolean).join(' ').toLowerCase().includes(q))) return;
    container.appendChild(renderPostElement(p, 'note', 'notesContainer'));
  });
}

window.initShared = initShared;
window.renderFeed = renderFeed;
window.setupQuickPost = setupQuickPost;
window.setupForm = setupForm;
window.setupSearch = setupSearch;
window.populateSubjects = populateSubjects;
window.setupSubjectClicks = setupSubjectClicks;
window.renderNotesBySubject = renderNotesBySubject;
window.getCurrentSubject = getCurrentSubject;

document.addEventListener('DOMContentLoaded', () => {
  initShared();
});
