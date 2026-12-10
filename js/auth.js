(function () {
    "use strict";

    const byId = (id) => document.getElementById(id);
    const read = (storage, key) => {
        try { return JSON.parse(storage.getItem(key)); } catch (error) { return null; }
    };
    const getUsers = () => read(localStorage, "classmate-users") || [];
    const sessionName = () =>
        read(sessionStorage, "classmate-session") || read(localStorage, "classmate-session");
    const currentUser = getUsers().find((user) => user.username === sessionName());

    async function hash(text) {
        const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
        return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
    }

    function showMessage(text) {
        byId("auth-message").textContent = text;
    }

    if (document.body.hasAttribute("data-protected")) {
        if (!currentUser) {
            location.replace("login.html");
            return;
        }
        const fullName = `${currentUser.firstName} ${currentUser.lastName}`;
        document.querySelectorAll(".user-details strong, .profile-overview-details h2")
            .forEach((element) => { element.textContent = fullName; });
        document.querySelectorAll(".user-avatar, .profile-avatar")
            .forEach((element) => { element.textContent = currentUser.firstName[0].toUpperCase(); });

        if (document.querySelector(".profile-form")) {
            const fields = {
                "first-name": "firstName", "last-name": "lastName",
                age: "age", email: "email", school: "school"
            };
            Object.entries(fields).forEach(([id, key]) => { byId(id).defaultValue = currentUser[key]; });
            document.querySelector(".information-row span").textContent = currentUser.username;
        }
    }

    document.querySelectorAll("[data-logout]").forEach((link) => {
        link.addEventListener("click", (event) => {
            event.preventDefault();
            sessionStorage.removeItem("classmate-session");
            localStorage.removeItem("classmate-session");
            location.href = "index.html";
        });
    });

    const registerForm = byId("registration-form");
    if (registerForm) {
        const password = byId("password");
        const confirmPassword = byId("confirm-password");
        const checkPasswords = () => confirmPassword.setCustomValidity(
            password.value === confirmPassword.value ? "" : "Passwords do not match.");
        password.addEventListener("input", checkPasswords);
        confirmPassword.addEventListener("input", checkPasswords);

        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const value = (id) => byId(id).value.trim();
            const users = getUsers();
            const username = value("username").toLowerCase();

            if (!username || !value("first-name") || !value("last-name")) {
                showMessage("Name and username cannot be blank.");
                return;
            }
            if (users.some((user) => user.username === username)) {
                showMessage("That username is already taken.");
                return;
            }
            try {
                users.push({
                    username, firstName: value("first-name"), lastName: value("last-name"),
                    age: value("age"), school: value("school"), email: value("email"),
                    passwordHash: await hash(password.value)
                });
                localStorage.setItem("classmate-users", JSON.stringify(users));
                location.href = "login.html?registered";
            } catch (error) {
                showMessage("This browser could not save the account.");
            }
        });
    }

    const loginForm = byId("login-form");
    if (loginForm) {
        if (location.search === "?registered") {
            showMessage("Account created. You can now sign in.");
        }
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();
            const username = byId("username").value.trim().toLowerCase();
            const passwordHash = await hash(byId("password").value);
            const match = getUsers().some(
                (user) => user.username === username && user.passwordHash === passwordHash);
            if (!match) {
                showMessage("Wrong username or password.");
                return;
            }
            const storage = byId("remember-me").checked ? localStorage : sessionStorage;
            storage.setItem("classmate-session", JSON.stringify(username));
            location.href = "dashboard.html";
        });
    }
})();
