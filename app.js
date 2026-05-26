
        import { initializeApp } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-app.js";
import { getFirestore, collection, query, orderBy, onSnapshot, deleteDoc, doc, addDoc, getDocs, where } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-auth.js";
import { getMessaging, getToken, onMessage } from "https://www.gstatic.com/firebasejs/12.12.1/firebase-messaging.js";

const firebaseConfig = {
    apiKey: "AIzaSyBdpj467SN0udNjyoBc4fmvl5ts4qev3W4",
    authDomain: "primsone-01.firebaseapp.com",
    projectId: "primsone-01",
    storageBucket: "primsone-01.firebasestorage.app",
    messagingSenderId: "596512957539",
    appId: "1:596512957539:web:1dda3fa118b5c0f4a98456"
};

const app  = initializeApp(firebaseConfig);
const db   = getFirestore(app);
const auth = getAuth(app);
const messaging = getMessaging(app);

const VAPID_KEY = "BD5pOjxNkwUpzKune7KTq2-cX_u5F7bCZBwu2riigbDL8qpL6c-2_nRaLksXiwBLTWMAsEzSSBF9Q6jTVkjVsv0";

// ===== NOTIFICATIONS =====
async function activerNotifications() {
    try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
            console.log("Notifications refusées.");
            return;
        }

        const swReg = await navigator.serviceWorker.register("./sw.js");

        const token = await getToken(messaging, {
            vapidKey: VAPID_KEY,
            serviceWorkerRegistration: swReg
        });

        if (token) {
            const q = query(collection(db, "tokens"), where("token", "==", token));
            const snap = await getDocs(q);

            if (snap.empty) {
                await addDoc(collection(db, "tokens"), {
                    token,
                    date: new Date().toISOString()
                });
                console.log("Token FCM sauvegardé.");
            }
        }
    } catch (err) {
        console.error("Erreur notifications :", err);
    }
}

// Notification quand l'app est OUVERTE
onMessage(messaging, (payload) => {
    const { title, body } = payload.notification || {};
    toast(` ${title} — ${body}`, "success");
});

// ===== ÉLÉMENTS =====
const loginScreen  = document.getElementById("loginScreen");
const appEl        = document.getElementById("app");
const loginEmail   = document.getElementById("loginEmail");
const loginPwd     = document.getElementById("loginPwd");
const loginBtn     = document.getElementById("loginBtn");
const loginError   = document.getElementById("loginError");
const logoutBtn    = document.getElementById("logoutBtn");
const contactList  = document.getElementById("contactList");
const panelEmpty   = document.getElementById("panelEmpty");
const panelContent = document.getElementById("panelContent");
const panelName    = document.getElementById("panelName");
const panelSub     = document.getElementById("panelSub");
const panelBody    = document.getElementById("panelBody");
const deleteBtn    = document.getElementById("deleteBtn");
const backBtn      = document.getElementById("backBtn");
const sidebar      = document.getElementById("sidebar");
const panel        = document.getElementById("panel");
const loader       = document.getElementById("loader");

const showLoader = () => loader.classList.add("on");
const hideLoader = () => loader.classList.remove("on");

function toast(msg, type = "success") {
    const t = document.createElement("div");
    t.className = `toast ${type}`;
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 3000);
}

// IDs lus (stockés localement)
const readIds = new Set(JSON.parse(localStorage.getItem("readIds") || "[]"));

function markRead(id) {
    readIds.add(id);
    localStorage.setItem("readIds", JSON.stringify([...readIds]));
}

let currentId = null;

// ===== AUTH STATE =====
onAuthStateChanged(auth, (user) => {
    if (user) {
        loginScreen.classList.add("out");
        setTimeout(() => loginScreen.style.display = "none", 350);
        appEl.classList.add("visible");
        loadContacts();
        activerNotifications(); // ← notifications activées à la connexion
    } else {
        loginScreen.style.display = "flex";
        loginScreen.classList.remove("out");
        appEl.classList.remove("visible");
    }
});

// ===== LOGIN =====
loginBtn.addEventListener("click", async () => {
    const email = loginEmail.value.trim();
    const pwd   = loginPwd.value;
    loginError.style.display = "none";

    if (!email || !pwd) {
        loginError.textContent = "Remplissez tous les champs.";
        loginError.style.display = "block";
        return;
    }

    showLoader();
    try {
        await signInWithEmailAndPassword(auth, email, pwd);
    } catch (err) {
        hideLoader();
        const msgs = {
            "auth/invalid-credential": "Email ou mot de passe incorrect.",
            "auth/wrong-password":      "Mot de passe incorrect.",
            "auth/user-not-found":      "Aucun compte trouvé.",
            "auth/too-many-requests":   "Trop de tentatives. Réessayez plus tard."
        };
        loginError.textContent = msgs[err.code] || "Erreur de connexion.";
        loginError.style.display = "block";
    } finally {
        hideLoader();
    }
});

loginPwd.addEventListener("keydown", e => { if (e.key === "Enter") loginBtn.click(); });

// ===== LOGOUT =====
logoutBtn.addEventListener("click", async () => {
    await signOut(auth);
    contactList.innerHTML = "";
    showEmpty();
    toast("Déconnecté.");
});

// ===== BACK (mobile) =====
backBtn.addEventListener("click", () => {
    panel.classList.remove("open");
    sidebar.classList.remove("hidden-mobile");
    currentId = null;
    document.querySelectorAll(".contact-item").forEach(i => i.classList.remove("active"));
});

// ===== AFFICHAGE =====
function showEmpty() {
    panelEmpty.style.display = "flex";
    panelContent.style.display = "none";
}

function showPanel(data, id) {
    panelEmpty.style.display = "none";
    panelContent.style.display = "flex";
    panelName.textContent = data.nom || "—";
    panelSub.textContent  = data.Filliere || "—";
    panelBody.innerHTML = `
        <div class="info-card">
            <div class="info-row">
                <span class="info-label">Telephone</span>
                <span class="info-value">${data.telephone || "—"}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Filiere</span>
                <span class="info-value">${data.Filliere || "—"}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Email</span>
                <span class="info-value">${data.email || "—"}</span>
            </div>
            <div class="info-row">
                <span class="info-label">Date</span>
                <span class="info-value">${data.date || "—"}</span>
            </div>
        </div>
    `;
    currentId = id;

    if (window.innerWidth <= 680) {
        sidebar.classList.add("hidden-mobile");
        panel.classList.add("open");
    }
}

// ===== SUPPRESSION =====
deleteBtn.addEventListener("click", async () => {
    if (!currentId) return;
    if (!confirm("Supprimer ce contact ? Action irreversible.")) return;
    showLoader();
    try {
        await deleteDoc(doc(db, "contacts", currentId));
        showEmpty();
        currentId = null;
        if (window.innerWidth <= 680) {
            panel.classList.remove("open");
            sidebar.classList.remove("hidden-mobile");
        }
        toast("Contact supprimé.");
    } catch (e) {
        toast("Erreur lors de la suppression.", "error");
    } finally {
        hideLoader();
    }
});

// ===== CHARGEMENT CONTACTS  =====
function loadContacts() {
    const q = query(collection(db, "contacts"), orderBy("date", "desc"));

    onSnapshot(q, (snapshot) => {
        contactList.innerHTML = "";
        let nonLus = 0; // ← compteur badge

        snapshot.forEach((snap) => {
            const data = snap.data();
            const id   = snap.id;
            const isUnread = !readIds.has(id);

            if (isUnread) nonLus++; // ← incrémenter si non lu

            const item = document.createElement("div");
            item.className = "contact-item" + (isUnread ? " unread" : "");
            item.dataset.id = id;

            const initials = (data.nom || "?").split(" ").map(w => w[0]).slice(0, 2).join("").toUpperCase();

            item.innerHTML = `
                <div class="avatar">${initials}</div>
                <div class="contact-info">
                    <div class="contact-top">
                        <span class="contact-name">${data.nom || "Inconnu"}</span>
                        <span class="contact-time ${isUnread ? 'unread-time' : ''}">${formatDate(data.date)}</span>
                    </div>
                    <div class="contact-bottom">
                        <span class="contact-preview">${data.Filliere || "—"}</span>
                        <span class="unread-dot"></span>
                    </div>
                </div>
            `;

            item.addEventListener("click", () => {
                markRead(id);
                item.classList.remove("unread");
                item.querySelector(".unread-dot").style.display = "none";
                item.querySelector(".contact-time").classList.remove("unread-time");

                document.querySelectorAll(".contact-item").forEach(i => i.classList.remove("active"));
                item.classList.add("active");

                showPanel(data, id);

                // Mettre à jour le badge après lecture
                nonLus = Math.max(0, nonLus - 1);
                if ('setAppBadge' in navigator) {
                    nonLus > 0 ? navigator.setAppBadge(nonLus) : navigator.clearAppBadge();
                }
            });

            contactList.appendChild(item);
        });

        // ===== BADGE SUR L'ICÔNE =====
        if ('setAppBadge' in navigator) {
            nonLus > 0 ? navigator.setAppBadge(nonLus) : navigator.clearAppBadge();
        }

    }, (err) => {
        console.error(err);
        toast("Erreur de chargement.", "error");
    });
}

// ===== FORMAT DATE =====
function formatDate(str) {
    if (!str) return "";
    try {
        const parts = str.split(" à ");
        const dateParts = parts[0].split("/");
        const today = new Date();
        const d = parseInt(dateParts[0]);
        const m = parseInt(dateParts[1]) - 1;
        const y = parseInt(dateParts[2]);
        const isToday = (today.getDate() === d && today.getMonth() === m && today.getFullYear() === y);
        return isToday ? (parts[1] || parts[0]) : `${dateParts[0]}/${dateParts[1]}`;
    } catch {
        return str.slice(0, 5);
    }
}
    