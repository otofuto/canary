// XSSエスケープと改行処理
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML.replace(/\n/g, '<br>');
}

// クッキー管理
function setCookie(name, value, days = 365) {
    const date = new Date();
    date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${date.toUTCString()}; path=/; SameSite=Strict`;
}

function getCookie(name) {
    const nameEQ = name + "=";
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
        let cookie = cookies[i].trim();
        if (cookie.indexOf(nameEQ) === 0) {
            return decodeURIComponent(cookie.substring(nameEQ.length));
        }
    }
    return null;
}

function deleteCookie(name) {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}

// パスワード管理
function getPassword() {
    let password = getCookie('canary_password');
    if (!password) {
        password = prompt('パスワードを入力してください:');
        if (password) {
            setCookie('canary_password', password);
        }
    }
    return password;
}

async function loadPosts() {
    try {
        const response = await fetch('app.php', {
            credentials: 'same-origin'
        });

        if (response.status === 401) {
            deleteCookie('canary_password');
            alert('パスワードが間違っています');
            location.reload();
            return;
        }

        const posts = await response.json();

        const timeline = document.querySelector('.timeline');
        const postsHTML = posts.map(post => `
            <div class="post" data-id="${post.id}">
                <div class="post-header">
                    <img src="img/my_icon.png" alt="アイコン" class="post-icon">
                    <div class="post-info">
                        <span class="post-date">${post.date}</span>
                    </div>
                    <div class="post-menu-container">
                        <button class="post-menu-btn">⋯</button>
                        <div class="post-menu">
                            <button class="delete-btn">削除</button>
                        </div>
                    </div>
                </div>
                <div class="post-content">
                    ${escapeHtml(post.content)}
                </div>
                ${post.image_type ? `<div class="post-image"><img src="image.php?id=${post.id}" alt="投稿画像"></div>` : ''}
            </div>
        `).join('');

        timeline.innerHTML = '<h2>タイムライン</h2>' + postsHTML;

        document.querySelectorAll('.post-menu-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const menu = btn.nextElementSibling;

                document.querySelectorAll('.post-menu').forEach(m => {
                    if (m !== menu) m.classList.remove('active');
                });

                menu.classList.toggle('active');
            });
        });

        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const post = e.target.closest('.post');
                const postId = post.dataset.id;

                if (confirm('この投稿を削除しますか？')) {
                    try {
                        await deletePost(postId);
                        post.remove();
                    } catch (error) {
                        console.error('削除エラー:', error);
                        alert('削除に失敗しました');
                    }
                }
            });
        });
    } catch (error) {
        console.error('投稿の取得に失敗:', error);
        alert('投稿の取得に失敗しました');
    }
}

async function deletePost(id) {
    const response = await fetch('app.php', {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },
        credentials: 'same-origin',
        body: `id=${id}`
    });

    if (!response.ok) {
        throw new Error('削除に失敗しました');
    }
}

async function createPost(content, imageData) {
    const formData = new FormData();
    formData.append('date', new Date().toISOString().split('T')[0]);
    formData.append('content', content);

    if (imageData) {
        formData.append('image_data', imageData.dataUrl);
        formData.append('image_type', 'image/jpeg');
    }

    const response = await fetch('app.php', {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
    });

    if (!response.ok) {
        throw new Error('投稿に失敗しました');
    }

    const result = await response.json();
    return result;
}

document.addEventListener('click', () => {
    document.querySelectorAll('.post-menu').forEach(menu => {
        menu.classList.remove('active');
    });
});

const modal = document.getElementById('postModal');
const fab = document.querySelector('.fab');
const closeBtn = document.querySelector('.modal-close');

fab.addEventListener('click', () => {
    modal.classList.add('active');
    document.getElementById('postText').focus();
});

closeBtn.addEventListener('click', () => {
    modal.classList.remove('active');
});

modal.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.classList.remove('active');
    }
});

document.querySelector('.header').addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

// 画像リサイズ機能
let resizedImageData = null;

async function resizeImage(file, maxSize = 500) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (e) => {
            const img = new Image();

            img.onload = () => {
                let width = img.width;
                let height = img.height;

                // アスペクト比を維持しながら500px以内に収める
                if (width > maxSize || height > maxSize) {
                    if (width > height) {
                        height = (height * maxSize) / width;
                        width = maxSize;
                    } else {
                        width = (width * maxSize) / height;
                        height = maxSize;
                    }
                }

                // Canvasでリサイズ
                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Base64に変換
                canvas.toBlob((blob) => {
                    resolve({
                        dataUrl: canvas.toDataURL('image/jpeg', 0.85),
                        blob: blob,
                        width: width,
                        height: height
                    });
                }, 'image/jpeg', 0.85);
            };

            img.onerror = reject;
            img.src = e.target.result;
        };

        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function handleImageSelect(inputId, previewId) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);

    input.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            const resized = await resizeImage(file);
            resizedImageData = resized;

            preview.innerHTML = `
                <img src="${resized.dataUrl}" alt="プレビュー">
                <button class="remove-image" type="button">&times;</button>
            `;

            preview.querySelector('.remove-image').addEventListener('click', () => {
                preview.innerHTML = '';
                input.value = '';
                resizedImageData = null;
            });
        } catch (error) {
            console.error('画像のリサイズに失敗:', error);
            alert('画像の処理に失敗しました');
        }
    });
}

// 初期化とパスワード認証
async function init() {
    const password = getPassword();
    if (!password) {
        alert('パスワードが必要です');
        return;
    }

    // パスワードが正しいか確認
    try {
        const response = await fetch('app.php', {
            credentials: 'same-origin'
        });

        if (response.status === 401) {
            deleteCookie('canary_password');
            alert('パスワードが間違っています');
            location.reload();
            return;
        }

        // 認証成功、コンテンツを読み込む
        await loadPosts();
    } catch (error) {
        console.error('初期化エラー:', error);
        alert('サーバーに接続できません');
    }
}

handleImageSelect('imageInputDesktop', 'imagePreviewDesktop');
handleImageSelect('imageInputMobile', 'imagePreviewMobile');

// 投稿ボタンのイベント
document.querySelectorAll('.post-button').forEach(button => {
    button.addEventListener('click', async () => {
        const isModal = button.closest('.modal');
        const textArea = isModal ? document.getElementById('postText') : document.getElementById('postTextDesktop');
        const imagePreview = isModal ? document.getElementById('imagePreviewMobile') : document.getElementById('imagePreviewDesktop');
        const imageInput = isModal ? document.getElementById('imageInputMobile') : document.getElementById('imageInputDesktop');

        const content = textArea.value.trim();

        if (!content) {
            alert('本文を入力してください');
            return;
        }

        button.disabled = true;
        button.textContent = '投稿中...';

        try {
            await createPost(content, resizedImageData);

            textArea.value = '';
            imagePreview.innerHTML = '';
            imageInput.value = '';
            resizedImageData = null;

            if (isModal) {
                modal.classList.remove('active');
            }

            await loadPosts();
            alert('投稿しました');
        } catch (error) {
            console.error('投稿エラー:', error);
        } finally {
            button.disabled = false;
            button.textContent = '投稿';
        }
    });
});

init();
