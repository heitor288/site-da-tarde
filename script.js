const STORAGE_MANUSCRIPT = 'nexus_manuscript';
const STORAGE_IMAGE_SIG = 'nexus_img_sig';

let currentImageData = '';
let currentDocumentName = 'documento-nexus.png';

const canvas = document.getElementById('canvas-assinatura');
const ctx = canvas.getContext('2d');

const previewWrapper = document.getElementById('preview-wrapper');
const previewImage = document.getElementById('main-doc-preview');
const overlay = document.getElementById('signature-overlay');

let drawing = false;
let isDraggingSignature = false;
let dragOffsetX = 0;
let dragOffsetY = 0;

function showTab(tabId) {
  document.querySelectorAll('.tab-content').forEach((tab) => tab.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach((btn) => btn.classList.remove('active'));

  document.getElementById(`tab-${tabId}`).classList.add('active');
  document.getElementById(`btn-${tabId}`).classList.add('active');
}

function realizarLogin(e) {
  e.preventDefault();

  const email = document.getElementById('email').value.trim();
  const avatar = document.getElementById('user-avatar');
  const loginPage = document.getElementById('page-login');
  const internalPage = document.getElementById('page-internal');

  if (email) {
    avatar.textContent = email.charAt(0).toUpperCase();
  }

  loginPage.classList.remove('active');
  loginPage.classList.add('hidden-screen');

  internalPage.classList.remove('hidden-screen');
  internalPage.classList.add('active');

  showTab('inicio');
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function realizarLogoff() {
  const loginPage = document.getElementById('page-login');
  const internalPage = document.getElementById('page-internal');

  internalPage.classList.remove('active');
  internalPage.classList.add('hidden-screen');

  loginPage.classList.remove('hidden-screen');
  loginPage.classList.add('active');

  document.getElementById('login-form').reset();
  currentImageData = '';
  document.getElementById('preview-actions-area').classList.add('hidden');
  document.getElementById('signed-actions').classList.add('hidden');
  overlay.classList.add('hidden');
  previewImage.removeAttribute('src');
  overlay.removeAttribute('src');
}

function processarDocumento(input) {
  const file = input.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    alert('Selecione apenas uma imagem.');
    input.value = '';
    return;
  }

  currentDocumentName = file.name.replace(/\.[^/.]+$/, '') + '-assinado.png';

  const reader = new FileReader();
  reader.onload = (e) => {
    currentImageData = e.target.result;
    previewImage.src = currentImageData;
    document.getElementById('preview-actions-area').classList.remove('hidden');
    document.getElementById('signed-actions').classList.add('hidden');

    overlay.classList.add('hidden');
    overlay.removeAttribute('src');
    resetSignaturePosition();
  };
  reader.readAsDataURL(file);
}

function resetSignaturePosition() {
  overlay.style.left = '20px';
  overlay.style.top = '20px';
  overlay.style.width = '150px';
}

function aplicarAssinatura() {
  if (!currentImageData) {
    alert('Carregue um documento antes de aplicar a assinatura.');
    return;
  }

  const sigImagem = localStorage.getItem(STORAGE_IMAGE_SIG);
  const sigManuscrita = localStorage.getItem(STORAGE_MANUSCRIPT);
  const sig = sigImagem || sigManuscrita;

  if (!sig || sig === 'null' || sig === 'undefined') {
    alert("Nenhuma assinatura cadastrada. Vá em 'Minha Assinatura' primeiro.");
    showTab('assinatura');
    return;
  }

  overlay.onload = () => {
    resetSignaturePosition();
    overlay.classList.remove('hidden');
    document.getElementById('signed-actions').classList.remove('hidden');
  };

  overlay.onerror = () => {
    alert('Não foi possível carregar a assinatura salva.');
  };

  overlay.src = sig;
}

async function gerarImagemFinal() {
  if (!currentImageData) {
    alert('Nenhum documento carregado.');
    return null;
  }

  const finalCanvas = document.createElement('canvas');
  const finalCtx = finalCanvas.getContext('2d');

  const docImg = await loadImage(currentImageData);

  finalCanvas.width = docImg.naturalWidth || docImg.width;
  finalCanvas.height = docImg.naturalHeight || docImg.height;
  finalCtx.drawImage(docImg, 0, 0, finalCanvas.width, finalCanvas.height);

  if (!overlay.classList.contains('hidden') && overlay.src) {
    const sigImg = await loadImage(overlay.src);

    const scaleX = finalCanvas.width / previewImage.clientWidth;
    const scaleY = finalCanvas.height / previewImage.clientHeight;

    const x = overlay.offsetLeft * scaleX;
    const y = overlay.offsetTop * scaleY;
    const w = overlay.clientWidth * scaleX;
    const h = overlay.clientHeight * scaleY;

    finalCtx.drawImage(sigImg, x, y, w, h);
  }

  return finalCanvas.toDataURL('image/png');
}


function baixarOriginal() {
  if (!currentImageData) {
    alert('Nenhum documento carregado.');
    return;
  }

  const link = document.createElement('a');
  link.download = currentDocumentName.replace('-assinado.png', '-original.png');
  link.href = currentImageData;
  link.click();
}

async function baixarImagem() {
  const finalDataUrl = await gerarImagemFinal();
  if (!finalDataUrl) return;

  const link = document.createElement('a');
  link.download = currentDocumentName;
  link.href = finalDataUrl;
  link.click();
}

async function imprimirImagem() {
  const finalDataUrl = await gerarImagemFinal();
  if (!finalDataUrl) return;

  const win = window.open('', '_blank');
  if (!win) {
    alert('O navegador bloqueou a janela de impressão.');
    return;
  }

  win.document.write(`
    <html>
      <head>
        <title>Imprimir documento</title>
        <style>
          body {
            margin: 0;
            display: flex;
            justify-content: center;
            align-items: flex-start;
            background: #fff;
          }
          img {
            max-width: 100%;
            height: auto;
            display: block;
          }
        </style>
      </head>
      <body>
        <img id="print-image" src="${finalDataUrl}" />
        <script>
          const img = document.getElementById('print-image');
          img.onload = () => { window.print(); };
        <\/script>
      </body>
    </html>
  `);
  win.document.close();
}

function finalizarEnvio() {
  if (!currentImageData) {
    alert('Carregue um documento antes de processar.');
    return;
  }

  alert('Documento enviado e processado com sucesso!');
  showTab('inicio');
}

function getCanvasCoordinates(e) {
  const rect = canvas.getBoundingClientRect();
  let clientX;
  let clientY;

  if (e.touches && e.touches[0]) {
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  } else if (e.changedTouches && e.changedTouches[0]) {
    clientX = e.changedTouches[0].clientX;
    clientY = e.changedTouches[0].clientY;
  } else {
    clientX = e.clientX;
    clientY = e.clientY;
  }

  return {
    x: (clientX - rect.left) * (canvas.width / rect.width),
    y: (clientY - rect.top) * (canvas.height / rect.height)
  };
}

function startDrawing(e) {
  e.preventDefault();
  drawing = true;

  const pos = getCanvasCoordinates(e);
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y);
}

function draw(e) {
  if (!drawing) return;
  e.preventDefault();

  const pos = getCanvasCoordinates(e);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#343434';
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();
}

function stopDrawing() {
  if (!drawing) return;
  drawing = false;
  ctx.closePath();
}

function limparAssinatura() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function canvasEstaVazio() {
  const blankCanvas = document.createElement('canvas');
  blankCanvas.width = canvas.width;
  blankCanvas.height = canvas.height;
  return canvas.toDataURL() === blankCanvas.toDataURL();
}

function salvarAssinatura() {
  if (canvasEstaVazio()) {
    alert('Desenhe uma assinatura antes de salvar.');
    return;
  }

  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvas.width;
  tempCanvas.height = canvas.height;
  const tempCtx = tempCanvas.getContext('2d');

  tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
  tempCtx.drawImage(canvas, 0, 0);

  localStorage.setItem(STORAGE_MANUSCRIPT, tempCanvas.toDataURL('image/png'));
  alert('Manuscrito cadastrado!');
}

function salvarAssinaturaImagem() {
  const src = document.getElementById('signature-preview').src;

  if (!src) {
    alert('Selecione uma imagem de assinatura primeiro.');
    return;
  }

  localStorage.setItem(STORAGE_IMAGE_SIG, src);
  alert('Imagem da assinatura salva!');
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function iniciarDragAssinatura(e) {
  if (overlay.classList.contains('hidden')) return;

  e.preventDefault();
  isDraggingSignature = true;

  const wrapperRect = previewWrapper.getBoundingClientRect();

  let clientX;
  let clientY;

  if (e.touches && e.touches[0]) {
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  } else {
    clientX = e.clientX;
    clientY = e.clientY;
  }

  dragOffsetX = clientX - wrapperRect.left - overlay.offsetLeft;
  dragOffsetY = clientY - wrapperRect.top - overlay.offsetTop;
}

function moverAssinatura(e) {
  if (!isDraggingSignature) return;

  e.preventDefault();
  const wrapperRect = previewWrapper.getBoundingClientRect();

  let clientX;
  let clientY;

  if (e.touches && e.touches[0]) {
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  } else {
    clientX = e.clientX;
    clientY = e.clientY;
  }

  let newX = clientX - wrapperRect.left - dragOffsetX;
  let newY = clientY - wrapperRect.top - dragOffsetY;

  const maxX = previewImage.clientWidth - overlay.clientWidth;
  const maxY = previewImage.clientHeight - overlay.clientHeight;

  newX = Math.max(0, Math.min(newX, maxX));
  newY = Math.max(0, Math.min(newY, maxY));

  overlay.style.left = `${newX}px`;
  overlay.style.top = `${newY}px`;
}

function pararDragAssinatura() {
  isDraggingSignature = false;
}

document.getElementById('login-form').addEventListener('submit', realizarLogin);
document.getElementById('logout-btn').addEventListener('click', realizarLogoff);

document.querySelectorAll('[data-tab]').forEach((button) => {
  button.addEventListener('click', () => showTab(button.dataset.tab));
});

document.getElementById('doc-upload').addEventListener('change', function () {
  processarDocumento(this);
});

document.getElementById('download-btn').addEventListener('click', baixarOriginal);
document.getElementById('print-btn').addEventListener('click', imprimirImagem);
document.getElementById('sign-btn').addEventListener('click', aplicarAssinatura);
document.getElementById('process-btn').addEventListener('click', finalizarEnvio);

document.getElementById('clear-signature-btn').addEventListener('click', limparAssinatura);
document.getElementById('save-drawn-signature-btn').addEventListener('click', salvarAssinatura);
document.getElementById('save-image-signature-btn').addEventListener('click', salvarAssinaturaImagem);

document.getElementById('signature-image-upload').addEventListener('change', function () {
  const file = this.files[0];
  if (!file) return;

  if (!file.type.startsWith('image/')) {
    alert('Selecione apenas uma imagem.');
    this.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    document.getElementById('signature-preview').src = e.target.result;
    document.getElementById('img-preview-container').classList.remove('hidden');
  };
  reader.readAsDataURL(file);
});

canvas.addEventListener('mousedown', startDrawing);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', stopDrawing);
canvas.addEventListener('mouseleave', stopDrawing);

canvas.addEventListener('touchstart', startDrawing, { passive: false });
canvas.addEventListener('touchmove', draw, { passive: false });
canvas.addEventListener('touchend', stopDrawing);
canvas.addEventListener('touchcancel', stopDrawing);

overlay.addEventListener('mousedown', iniciarDragAssinatura);
overlay.addEventListener('touchstart', iniciarDragAssinatura, { passive: false });

document.addEventListener('mousemove', moverAssinatura);
document.addEventListener('mouseup', pararDragAssinatura);
document.addEventListener('touchmove', moverAssinatura, { passive: false });
document.addEventListener('touchend', pararDragAssinatura);
document.addEventListener('touchcancel', pararDragAssinatura);

document.getElementById('download-signed-btn').addEventListener('click', baixarImagem);
