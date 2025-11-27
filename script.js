// Storage keys
const STORAGE_KEYS = {
    MAILS: 'mail_ease_state_v1',
    EMAILJS_PUBLIC_KEY: 'emailjs_public_key',
    EMAILJS_SERVICE_ID: 'emailjs_service_id',
    EMAILJS_TEMPLATE_ID: 'emailjs_template_id',
    THEME: 'theme',
    DRAFT: 'mail_draft'
};

// EmailJS Configuration
const EMAILJS_CONFIG = {
    publicKey: '',
    serviceId: '',
    templateId: ''
};

// Default mail data
const mails = {
    inbox: [
        { id: 1, sender: "Aswini Kumar", subject: "Meeting Reminder", body: "Hey! Don't forget our meeting tomorrow at 10 AM in the conference room. Bring slides.", time: "9:42 AM" },
        { id: 2, sender: "Netflix", subject: "Your Subscription Update", body: "Your Netflix plan has renewed. Enjoy your shows!", time: "8:10 AM" },
        { id: 3, sender: "GitHub", subject: "Security Alert", body: "New login from Chrome on Windows. Review at https://github.com/settings/security-log", time: "Yesterday" },
        { id: 4, sender: "LinkedIn", subject: "New Connection", body: "Michael sent you a connection request. Check your profile.", time: "2 days ago" }
    ],
    starred: [{ id: 11, sender: "Dribbble", subject: "Your design got featured! 🎉", body: "Congratulations! Your MailEase dashboard mockup was featured!", time: "3 days ago" }],
    sent: [{ id: 21, sender: "You", subject: "MailEase UI Update", body: "Hi Team, I finished the UI. Please review the GitHub repo.", time: "Today" }],
    trash: [{ id: 31, sender: "Promo", subject: "Limited Offer", body: "Huge discounts next 24 hours.", time: "Last Week" }],
    settings: []
};

// DOM Elements
const elements = {
    mailList: document.getElementById('mailList'),
    viewer: document.getElementById('viewer'),
    sidebar: document.getElementById('sidebar'),
    navItems: document.querySelectorAll('.nav-item'),
    composeBtn: document.getElementById('composeBtn'),
    backdrop: document.getElementById('backdrop'),
    closeModal: document.getElementById('closeModal'),
    cancelCompose: document.getElementById('cancelCompose'),
    sendMailBtn: document.getElementById('sendMail'),
    saveDraftBtn: document.getElementById('saveDraft'),
    toInput: document.getElementById('to'),
    subjectInput: document.getElementById('subject'),
    messageInput: document.getElementById('message'),
    toast: document.getElementById('toast'),
    hambBtn: document.getElementById('hambBtn'),
    themeToggle: document.getElementById('themeToggle'),
    focusModeBtn: document.getElementById('focusModeBtn'),
    searchEl: document.getElementById('search')
};

// App State
let currentSection = 'inbox';
let focusOnly = false;

// Initialize EmailJS
function initializeEmailJS() {
    const publicKey = localStorage.getItem(STORAGE_KEYS.EMAILJS_PUBLIC_KEY);
    if (publicKey) {
        emailjs.init(publicKey);
        EMAILJS_CONFIG.publicKey = publicKey;
        EMAILJS_CONFIG.serviceId = localStorage.getItem(STORAGE_KEYS.EMAILJS_SERVICE_ID) || '';
        EMAILJS_CONFIG.templateId = localStorage.getItem(STORAGE_KEYS.EMAILJS_TEMPLATE_ID) || '';
    }
}

// Utility Functions
function escapeHTML(s = "") {
    return String(s)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
}

function setActiveNav(section) {
    elements.navItems.forEach(n => {
        if (n.dataset.section === section) {
            n.classList.add('active');
        } else {
            n.classList.remove('active');
        }
    });
}

function showToast(msg = 'Done', type = 'success') {
    elements.toast.textContent = msg;
    elements.toast.style.background = type === 'error' ? '#e74c3c' : '#222';
    elements.toast.classList.add('show');
    setTimeout(() => elements.toast.classList.remove('show'), 3000);
}

// Email Management
function findMailAndSection(id) {
    for (const sec in mails) {
        const idx = mails[sec].findIndex(m => m.id === Number(id));
        if (idx !== -1) return { mail: mails[sec][idx], section: sec, index: idx };
    }
    return null;
}

function removeMailById(id) {
    const found = findMailAndSection(id);
    if (!found) return null;
    const removed = mails[found.section].splice(found.index, 1)[0];
    return { mail: removed, from: found.section };
}

function isStarred(id) {
    return mails.starred.some(m => m.id === Number(id));
}

function toggleStar(id) {
    const found = findMailAndSection(id);
    if (!found) return null;
    const mailObj = found.mail;
    const starIdx = mails.starred.findIndex(m => m.id === mailObj.id);
    if (starIdx !== -1) {
        mails.starred.splice(starIdx, 1);
        return { action: 'removed', mail: mailObj };
    } else {
        mails.starred.unshift({ ...mailObj });
        return { action: 'added', mail: mailObj };
    }
}

// Persistence
function saveMailsToStorage() {
    try {
        localStorage.setItem(STORAGE_KEYS.MAILS, JSON.stringify(mails));
    } catch (err) {
        console.warn('Failed to save mails:', err);
    }
}

function loadMailsFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.MAILS);
        if (!raw) return;
        const stored = JSON.parse(raw);
        for (const key of Object.keys(mails)) {
            if (Array.isArray(stored[key])) mails[key] = stored[key];
        }
    } catch (err) {
        console.warn('Failed to load mails:', err);
    }
}

// Validation
const urlRegex = /https?:\/\/(www\.)?[-A-Za-z0-9@:%._+~#=]{1,256}\.[A-Za-z]{2,6}\b([-A-Za-z0-9@:%_+.~#?&//=]*)/gim;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clearErrors() {
    const errorBox = document.getElementById('compose-errors');
    if (errorBox) errorBox.innerHTML = '';
    [elements.toInput, elements.subjectInput, elements.messageInput].forEach(el => el.classList.remove('input-invalid'));
}

function showError(field, msg) {
    field.classList.add('input-invalid');
    const errorBox = document.getElementById('compose-errors');
    if (errorBox) {
        const div = document.createElement('div');
        div.textContent = msg;
        errorBox.appendChild(div);
    }
}

function extractUrls(text) {
    return [...new Set((text.match(urlRegex) || []).map(u => u.trim()))];
}

function validateCompose() {
    clearErrors();
    let valid = true;
    const toVal = elements.toInput.value.trim();
    const subjectVal = elements.subjectInput.value.trim();
    const messageVal = elements.messageInput.value.trim();

    if (!toVal) {
        showError(elements.toInput, 'Recipient email is required.');
        valid = false;
    } else if (!emailRegex.test(toVal)) {
        showError(elements.toInput, 'Invalid email format.');
        valid = false;
    }

    if (!subjectVal) {
        showError(elements.subjectInput, 'Subject is required.');
        valid = false;
    }

    if (!messageVal) {
        showError(elements.messageInput, 'Message cannot be empty.');
        valid = false;
    }

    const urls = extractUrls(messageVal);
    const nonHttps = urls.filter(u => !u.startsWith('https://'));
    if (nonHttps.length > 0) {
        showError(elements.messageInput, 'Only https links allowed: ' + nonHttps.join(', '));
        valid = false;
    }
    if (urls.length > 5) {
        showError(elements.messageInput, `Too many links (${urls.length}). Max 5.`);
        valid = false;
    }

    return { valid, urls };
}

// Render Functions
function renderList(section) {
    currentSection = section;
    elements.mailList.innerHTML = '';

    // Special handling for settings
    if (section === 'settings') {
        renderSettings();
        return;
    }

    let list = mails[section] || [];
    if (focusOnly) list = mails.starred;

    if (!list || list.length === 0) {
        elements.mailList.innerHTML = `<div style="padding:20px;color:var(--muted)">No messages.</div>`;
        elements.viewer.innerHTML = `
            <h2>${focusOnly ? 'Focus' : (section[0].toUpperCase() + section.slice(1))}</h2>
            <div class="meta">No messages to show.</div>
        `;
        return;
    }

    list.forEach(mail => {
        const item = document.createElement('div');
        item.className = 'mail-item';
        item.tabIndex = 0;
        item.dataset.id = mail.id;

        const starIcon = isStarred(mail.id) ? 'fa-solid fa-star' : 'fa-regular fa-star';

        item.innerHTML = `
            <div class="mail-left">
                <h4>${escapeHTML(mail.sender)}</h4>
                <p>${escapeHTML(mail.subject)}</p>
                <div class="mail-time">${escapeHTML(mail.time)}</div>
            </div>
            <div class="mail-actions">
                <button class="star-btn" title="Star" aria-label="Star">
                    <i class="${starIcon}"></i>
                </button>
                <button class="delete-btn" title="Delete" aria-label="Delete">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;

        item.addEventListener('click', (e) => {
            if (e.target.closest('.mail-actions')) return;
            openMail(mail, item);
        });

        item.addEventListener('keydown', e => {
            if (e.key === 'Enter') openMail(mail, item);
        });

        elements.mailList.appendChild(item);
    });

    elements.viewer.innerHTML = `
        <h2>${focusOnly ? 'Focus' : (section[0].toUpperCase() + section.slice(1))}</h2>
        <div class="meta">${list.length} message${list.length > 1 ? 's' : ''}</div>
        <p style="opacity:.9">Select a message to read.</p>
    `;
}

function renderSettings() {
    const publicKey = localStorage.getItem(STORAGE_KEYS.EMAILJS_PUBLIC_KEY) || '';
    const serviceId = localStorage.getItem(STORAGE_KEYS.EMAILJS_SERVICE_ID) || '';
    const templateId = localStorage.getItem(STORAGE_KEYS.EMAILJS_TEMPLATE_ID) || '';

    elements.viewer.innerHTML = `
        <h2>Settings</h2>
        <div class="meta">Configure your email settings and EmailJS integration</div>
        
        <div class="config-panel">
            <h3><i class="fa-solid fa-key"></i> EmailJS Configuration</h3>
            <p>Configure EmailJS to send real emails from this application.</p>
            
            <div class="config-form">
                <div class="config-input">
                    <label for="emailjsPublicKey">Public Key</label>
                    <input type="text" id="emailjsPublicKey" value="${publicKey}" placeholder="Enter your EmailJS Public Key">
                </div>
                
                <div class="config-input">
                    <label for="emailjsServiceId">Service ID</label>
                    <input type="text" id="emailjsServiceId" value="${serviceId}" placeholder="Enter your EmailJS Service ID">
                </div>
                
                <div class="config-input">
                    <label for="emailjsTemplateId">Template ID</label>
                    <input type="text" id="emailjsTemplateId" value="${templateId}" placeholder="Enter your EmailJS Template ID">
                </div>
                
                <button class="btn send" id="saveEmailJSConfig">
                    <i class="fa-solid fa-save"></i> Save Configuration
                </button>
                
                <div class="config-status hidden" id="configStatus">
                    <i class="fa-solid fa-check-circle"></i>
                    <span id="configStatusText">Configuration saved successfully!</span>
                </div>
            </div>
            
            <div style="margin-top: 15px; font-size: 0.9rem; color: var(--muted);">
                <p><strong>Don't have EmailJS keys?</strong> <a href="https://www.emailjs.com" target="_blank" style="color: var(--accent1);">Sign up for free</a> and follow these steps:</p>
                <ol style="margin-left: 20px; margin-top: 10px;">
                    <li>Create an account at EmailJS.com</li>
                    <li>Add an email service (Gmail, Outlook, etc.)</li>
                    <li>Create an email template with variables: {{to_email}}, {{subject}}, {{message}}</li>
                    <li>Copy your keys from the dashboard</li>
                </ol>
            </div>
        </div>

        <div class="test-email-section">
            <h3><i class="fa-solid fa-paper-plane"></i> Test Email Configuration</h3>
            <p>Send a test email to verify your EmailJS setup is working correctly.</p>
            
            <div class="config-form">
                <div class="config-input">
                    <label for="testToEmail">Test Recipient Email</label>
                    <input type="email" id="testToEmail" placeholder="Enter test recipient email">
                </div>
                
                <div class="config-input">
                    <label for="testSubject">Test Subject</label>
                    <input type="text" id="testSubject" value="Test Email from MailEase" placeholder="Enter test subject">
                </div>
                
                <div class="config-input">
                    <label for="testMessage">Test Message</label>
                    <textarea id="testMessage" placeholder="Enter test message">This is a test email from MailEase to verify EmailJS configuration.</textarea>
                </div>
                
                <button class="btn send" id="sendTestEmail">
                    <i class="fa-solid fa-paper-plane"></i> Send Test Email
                </button>
                
                <div class="config-status hidden" id="testEmailStatus">
                    <i class="fa-solid fa-check-circle"></i>
                    <span id="testEmailStatusText">Test email sent successfully!</span>
                </div>
            </div>
        </div>
    `;

    setupSettingsHandlers();
}

function setupSettingsHandlers() {
    // Save EmailJS Configuration
    document.getElementById('saveEmailJSConfig').addEventListener('click', function() {
        const publicKey = document.getElementById('emailjsPublicKey').value.trim();
        const serviceId = document.getElementById('emailjsServiceId').value.trim();
        const templateId = document.getElementById('emailjsTemplateId').value.trim();

        if (!publicKey || !serviceId || !templateId) {
            showConfigStatus('Please fill in all EmailJS configuration fields', 'error');
            return;
        }

        localStorage.setItem(STORAGE_KEYS.EMAILJS_PUBLIC_KEY, publicKey);
        localStorage.setItem(STORAGE_KEYS.EMAILJS_SERVICE_ID, serviceId);
        localStorage.setItem(STORAGE_KEYS.EMAILJS_TEMPLATE_ID, templateId);

        emailjs.init(publicKey);
        EMAILJS_CONFIG.publicKey = publicKey;
        EMAILJS_CONFIG.serviceId = serviceId;
        EMAILJS_CONFIG.templateId = templateId;

        showConfigStatus('EmailJS configuration saved successfully!', 'success');
    });

    // Send Test Email
    document.getElementById('sendTestEmail').addEventListener('click', function() {
        const publicKey = EMAILJS_CONFIG.publicKey;
        const serviceId = EMAILJS_CONFIG.serviceId;
        const templateId = EMAILJS_CONFIG.templateId;

        if (!publicKey || !serviceId || !templateId) {
            showTestEmailStatus('Please save EmailJS configuration first', 'error');
            return;
        }

        const toEmail = document.getElementById('testToEmail').value.trim();
        const subject = document.getElementById('testSubject').value.trim();
        const message = document.getElementById('testMessage').value.trim();

        if (!toEmail) {
            showTestEmailStatus('Please enter a test recipient email', 'error');
            return;
        }

        const button = document.getElementById('sendTestEmail');
        const originalText = button.innerHTML;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
        button.disabled = true;

        const templateParams = {
            to_email: toEmail,
            subject: subject,
            message: message,
            from_name: 'MailEase Test'
        };

        emailjs.send(serviceId, templateId, templateParams)
            .then((response) => {
                showTestEmailStatus(`Test email sent successfully to ${toEmail}!`, 'success');
                
                // Add to sent folder
                const newMail = {
                    id: Date.now(),
                    sender: 'You',
                    subject: subject,
                    body: message,
                    time: 'Just now',
                    recipient: toEmail
                };
                mails.sent.unshift(newMail);
                saveMailsToStorage();
            })
            .catch((error) => {
                showTestEmailStatus('Failed to send test email: ' + (error.text || 'Please check your configuration'), 'error');
            })
            .finally(() => {
                button.innerHTML = originalText;
                button.disabled = false;
            });
    });
}

function showConfigStatus(message, type) {
    const statusEl = document.getElementById('configStatus');
    const statusText = document.getElementById('configStatusText');
    
    statusText.textContent = message;
    statusEl.className = 'config-status';
    
    if (type === 'error') {
        statusEl.innerHTML = '<i class="fa-solid fa-exclamation-circle"></i><span id="configStatusText">' + message + '</span>';
        statusEl.style.color = '#e74c3c';
    } else {
        statusEl.innerHTML = '<i class="fa-solid fa-check-circle"></i><span id="configStatusText">' + message + '</span>';
        statusEl.style.color = '#27ae60';
    }
    
    statusEl.classList.remove('hidden');
    
    // Update the status text element reference since we recreated it
    document.getElementById('configStatusText').textContent = message;
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        statusEl.classList.add('hidden');
    }, 5000);
}

function showTestEmailStatus(message, type) {
    const statusEl = document.getElementById('testEmailStatus');
    const statusText = document.getElementById('testEmailStatusText');
    
    statusText.textContent = message;
    statusEl.className = 'config-status';
    
    if (type === 'error') {
        statusEl.innerHTML = '<i class="fa-solid fa-exclamation-circle"></i><span id="testEmailStatusText">' + message + '</span>';
        statusEl.style.color = '#e74c3c';
    } else {
        statusEl.innerHTML = '<i class="fa-solid fa-check-circle"></i><span id="testEmailStatusText">' + message + '</span>';
        statusEl.style.color = '#27ae60';
    }
    
    statusEl.classList.remove('hidden');
    
    // Update the status text element reference since we recreated it
    document.getElementById('testEmailStatusText').textContent = message;
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        statusEl.classList.add('hidden');
    }, 5000);
}

// Open Mail Function
function openMail(mail, item) {
    document.querySelectorAll('.mail-item').forEach(m => m.classList.remove('active'));
    item.classList.add('active');

    focusOnly = true;
    document.body.classList.add('focus-mode');
    elements.focusModeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';

    setActiveNav('');

    elements.viewer.innerHTML = `
        <h2>${escapeHTML(mail.subject)}</h2>
        <div class="meta">From: <strong>${escapeHTML(mail.sender)}</strong> • ${escapeHTML(mail.time)}</div>
        <p style="white-space: pre-wrap; line-height: 1.5;">${escapeHTML(mail.body)}</p>
    `;

    if (window.innerWidth <= 920) {
        document.querySelectorAll('.mail-content-mobile').forEach(n => n.remove());
        const clone = elements.viewer.cloneNode(true);
        clone.classList.add('mail-content-mobile');
        clone.style.display = 'block';
        clone.style.padding = '12px';
        clone.style.background = getComputedStyle(document.body).getPropertyValue('--card') || '#fbf8ff';
        item.insertAdjacentElement('afterend', clone);
        clone.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
        elements.viewer.style.display = 'block';
    }
}

// Compose Modal Functions
function openCompose() {
    // Load draft if available
    const draft = localStorage.getItem(STORAGE_KEYS.DRAFT);
    if (draft) {
        try {
            const obj = JSON.parse(draft);
            elements.toInput.value = obj.to || '';
            elements.subjectInput.value = obj.subject || '';
            elements.messageInput.value = obj.message || '';
        } catch (e) { /* ignore */ }
    } else {
        elements.toInput.value = elements.subjectInput.value = elements.messageInput.value = '';
    }

    elements.backdrop.style.display = 'flex';
    elements.backdrop.setAttribute('aria-hidden', 'false');
    elements.toInput.focus();
    clearErrors();
}

function closeCompose() {
    elements.backdrop.style.display = 'none';
    elements.backdrop.setAttribute('aria-hidden', 'true');
    clearErrors();
}

// Save Draft
function saveDraft() {
    const draft = {
        to: elements.toInput.value.trim(),
        subject: elements.subjectInput.value.trim(),
        message: elements.messageInput.value.trim(),
        savedAt: new Date().toISOString()
    };
    localStorage.setItem(STORAGE_KEYS.DRAFT, JSON.stringify(draft));
    showToast('Draft saved');
}

// Send Email
async function sendEmail() {
    const { valid } = validateCompose();
    if (!valid) return false;

    const publicKey = EMAILJS_CONFIG.publicKey;
    const serviceId = EMAILJS_CONFIG.serviceId;
    const templateId = EMAILJS_CONFIG.templateId;

    if (!publicKey || !serviceId || !templateId) {
        showToast('Please configure EmailJS first in Settings tab', 'error');
        setActiveNav('settings');
        renderList('settings');
        closeCompose();
        return false;
    }

    const originalText = elements.sendMailBtn.innerHTML;
    elements.sendMailBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Sending...';
    elements.sendMailBtn.disabled = true;

    const recipientEmail = elements.toInput.value.trim();
    const subject = elements.subjectInput.value.trim();
    const message = elements.messageInput.value.trim();

    const templateParams = {
        to_email: recipientEmail,
        subject: subject,
        message: message,
        from_name: 'MailEase User'
    };

    try {
        const response = await emailjs.send(serviceId, templateId, templateParams);
        console.log('Email sent successfully!', response.status, response.text);
        
        // Add to sent folder
        const newMail = {
            id: Date.now(),
            sender: 'You',
            subject: subject,
            body: message,
            time: 'Just now',
            recipient: recipientEmail
        };
        mails.sent.unshift(newMail);
        saveMailsToStorage();

        localStorage.removeItem(STORAGE_KEYS.DRAFT);
        showToast(`Email sent to ${recipientEmail} successfully! ✔`);
        closeCompose();

        if (currentSection === 'sent') renderList('sent');
        return true;
    } catch (error) {
        console.error('Failed to send email:', error);
        showToast('Failed to send email. Please check your EmailJS configuration in Settings.', 'error');
        return false;
    } finally {
        elements.sendMailBtn.innerHTML = originalText;
        elements.sendMailBtn.disabled = false;
    }
}

// Event Listeners
function setupEventListeners() {
    // Compose Modal
    elements.composeBtn.addEventListener('click', openCompose);
    elements.closeModal.addEventListener('click', closeCompose);
    elements.cancelCompose.addEventListener('click', closeCompose);
    elements.backdrop.addEventListener('click', (e) => {
        if (e.target === elements.backdrop) closeCompose();
    });

    // Save Draft
    elements.saveDraftBtn.addEventListener('click', (e) => {
        e.preventDefault();
        saveDraft();
    });

    // Send Email
    elements.sendMailBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        await sendEmail();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            if (elements.backdrop.style.display === 'flex') elements.sendMailBtn.click();
        }
        if (e.key === 'Escape') {
            if (elements.backdrop.style.display === 'flex') closeCompose();
            if (document.body.classList.contains('focus-mode')) {
                // Exit focus mode
                focusOnly = false;
                document.body.classList.remove('focus-mode');
                setActiveNav('inbox');
                renderList('inbox');
                elements.focusModeBtn.innerHTML = '<i class="fa-solid fa-bullseye"></i>';
            }
        }
    });

    // Mail Actions (Star/Delete)
    elements.mailList.addEventListener('click', (e) => {
        const deleteBtn = e.target.closest('.delete-btn');
        const starBtn = e.target.closest('.star-btn');
        const item = e.target.closest('.mail-item');
        if (!item) return;
        const id = item.dataset.id;
        if (deleteBtn) {
            e.stopPropagation();
            const removed = removeMailById(id);
            if (removed) {
                mails.trash.unshift(removed.mail);
                const sidx = mails.starred.findIndex(m => m.id === Number(id));
                if (sidx !== -1) mails.starred.splice(sidx, 1);

                saveMailsToStorage();
                showToast('Moved to Trash');
                renderList(currentSection);
            }
            return;
        }
        if (starBtn) {
            e.stopPropagation();
            const result = toggleStar(id);
            if (result && result.action === 'added') showToast('Starred');
            if (result && result.action === 'removed') showToast('Unstarred');

            saveMailsToStorage();
            renderList(currentSection);
            return;
        }
    });

    // Navigation
    elements.navItems.forEach(n => n.addEventListener('click', () => {
        setActiveNav(n.dataset.section);
        focusOnly = false;
        document.body.classList.remove('focus-mode');
        elements.focusModeBtn.innerHTML = '<i class="fa-solid fa-bullseye"></i>';
        renderList(n.dataset.section);
        if (window.innerWidth <= 920) elements.sidebar.classList.remove('active');
    }));

    // Hamburger Menu
    elements.hambBtn.addEventListener('click', () => {
        elements.sidebar.classList.toggle('active');
    });

    // Close sidebar when clicking outside on mobile
    document.addEventListener('click', (e) => {
        if (window.innerWidth > 920) return;
        if (!elements.sidebar.contains(e.target) && !elements.hambBtn.contains(e.target)) {
            elements.sidebar.classList.remove('active');
        }
    });

    // Search
    elements.searchEl.addEventListener('input', (e) => {
        const q = e.target.value.toLowerCase().trim();
        if (currentSection === 'settings') {
            Array.from(document.querySelectorAll('.mail-item')).forEach(item => {
                item.style.display = item.innerText.toLowerCase().includes(q) ? '' : 'none';
            });
            return;
        }

        const baseList = focusOnly ? mails.starred : (mails[currentSection] || []);
        const filtered = baseList.filter(mail =>
            mail.subject.toLowerCase().includes(q) ||
            mail.sender.toLowerCase().includes(q) ||
            (mail.body || '').toLowerCase().includes(q)
        );

        elements.mailList.innerHTML = '';
        if (filtered.length === 0) {
            elements.mailList.innerHTML = `<div style="padding:20px;color:var(--muted)">No results found.</div>`;
            elements.viewer.innerHTML = `<h2>Search</h2><div class="meta">No results</div>`;
            return;
        }

        filtered.forEach(mail => {
            const item = document.createElement('div');
            item.className = 'mail-item';
            item.dataset.id = mail.id;

            const starIcon = isStarred(mail.id) ? 'fa-solid fa-star' : 'fa-regular fa-star';

            item.innerHTML = `
                <div class="mail-left">
                    <h4>${escapeHTML(mail.sender)}</h4>
                    <p>${escapeHTML(mail.subject)}</p>
                    <div style="color:var(--muted);font-size:.85rem">${escapeHTML(mail.time)}</div>
                </div>
                <div class="mail-actions">
                    <button class="star-btn" title="Star" aria-label="Star"><i class="${starIcon}"></i></button>
                    <button class="delete-btn" title="Delete" aria-label="Delete"><i class="fa-solid fa-trash"></i></button>
                </div>
            `;

            item.addEventListener('click', e => {
                if (e.target.closest('.mail-actions')) return;
                openMail(mail, item);
            });

            elements.mailList.appendChild(item);
        });
    });

    // Theme Toggle
    elements.themeToggle.addEventListener('click', () => {
        document.body.classList.toggle('dark');
        const isDark = document.body.classList.contains('dark');
        localStorage.setItem(STORAGE_KEYS.THEME, isDark ? 'dark' : 'light');
        elements.themeToggle.innerHTML = isDark ? '<i class="fa-solid fa-sun"></i>' : '<i class="fa-solid fa-moon"></i>';
    });

    // Focus Mode
    elements.focusModeBtn.addEventListener('click', () => {
        focusOnly = !focusOnly;
        if (focusOnly) {
            document.body.classList.add('focus-mode');
            setActiveNav('');
            renderList('inbox');
            elements.viewer.innerHTML = `<h2>Focus</h2><div class="meta">${mails.starred.length} starred</div><p style="opacity:.9">Showing starred items only. Click any to open.</p>`;
            elements.focusModeBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        } else {
            document.body.classList.remove('focus-mode');
            setActiveNav('inbox');
            renderList('inbox');
            elements.focusModeBtn.innerHTML = '<i class="fa-solid fa-bullseye"></i>';
        }
    });
}

// Initialize Application
function init() {
    // Load persisted data
    loadMailsFromStorage();
    
    // Initialize EmailJS
    initializeEmailJS();
    
    // Set theme
    if (localStorage.getItem(STORAGE_KEYS.THEME) === 'dark') {
        document.body.classList.add('dark');
        elements.themeToggle.innerHTML = '<i class="fa-solid fa-sun"></i>';
    }
    
    // Set up event listeners
    setupEventListeners();
    
    // Initial render
    setTimeout(() => {
        renderList('inbox');
        setActiveNav('inbox');
    }, 50);
    
    if (window.innerWidth > 920) elements.viewer.style.display = 'block';
}

// Start the application
init();