const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getMessaging } = require("firebase-admin/messaging");
const { getFirestore } = require("firebase-admin/firestore");

initializeApp();

// ===== DÉCLENCHEUR : nouveau contact dans Firestore =====
exports.notifierNouvelInscrit = onDocumentCreated("contacts/{contactId}", async (event) => {
    const data = event.data.data();
    const nom      = data.nom      || "Inconnu";
    const filliere = data.Filliere || "—";
    const tel      = data.telephone || "—";

    const db = getFirestore();

    // Récupérer tous les tokens FCM enregistrés
    const tokensSnap = await db.collection("tokens").get();

    if (tokensSnap.empty) {
        console.log("Aucun token enregistré.");
        return;
    }

    const tokens = tokensSnap.docs.map(doc => doc.data().token).filter(Boolean);

    if (tokens.length === 0) return;

    // Message de notification
    const message = {
        notification: {
            title: `🎓 Nouvelle inscription`,
            body: `${nom} — ${filliere}`
        },
        data: {
            nom,
            filliere,
            telephone: tel
        },
        webpush: {
            notification: {
                title: `🎓 Nouvelle inscription`,
                body: `${nom} — ${filliere}`,
                icon: "/icons/icon-192.png",
                badge: "/icons/icon-72.png",
                vibrate: "200,100,200",
                tag: "nouvelle-inscription",
                renotify: "true"
            },
            fcmOptions: {
                link: "/"
            }
        },
        tokens: tokens
    };

    try {
        const response = await getMessaging().sendEachForMulticast(message);
        console.log(`Notifications envoyées : ${response.successCount}/${tokens.length}`);

        // Supprimer les tokens invalides
        const invalides = [];
        response.responses.forEach((res, i) => {
            if (!res.success) {
                console.error("Token invalide :", tokens[i], res.error?.code);
                if (
                    res.error?.code === "messaging/invalid-registration-token" ||
                    res.error?.code === "messaging/registration-token-not-registered"
                ) {
                    invalides.push(tokens[i]);
                }
            }
        });

        // Nettoyage tokens invalides
        if (invalides.length > 0) {
            const batch = db.batch();
            const snap = await db.collection("tokens").where("token", "in", invalides).get();
            snap.forEach(doc => batch.delete(doc.ref));
            await batch.commit();
            console.log(`${invalides.length} token(s) invalide(s) supprimé(s).`);
        }

    } catch (err) {
        console.error("Erreur envoi notification :", err);
    }
});