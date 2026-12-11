export default {
    props: ['loggedIn'],
    template: `
    <div>
        <div class="navbar navbar-light bg-light">
            <router-link to="/" class="navbar-brand fw-bold text-primary d-flex align-items-center gap-2 mb-0">
                    <span style="font-size: 1.35rem;">🚗</span>
                    <span>SmartPark</span>
                </router-link>
        </div>
        <div class="row border">
            <div class="col" style="height: 750px;">
                <div class="border mx-auto mt-5 shadow-lg px-4 py-3" style="height: auto; width: 320px;">
                    <div>
                        <div class="bg-light text-primary py-1 mb-3">
                            <h2 class="text-center my-2">Login Form</h2>
                        </div>
                        <p v-if="message" class="text-danger text-center small">{{ message }}</p>

                        <form @submit.prevent="loginUser" ref="loginForm">
                            <div class="mx-2 mb-3">
                                <label for="email" class="form-label">Email address</label>
                                <input type="email" class="form-control" id="email" v-model="formData.email" required placeholder="name@example.com"/>
                            </div>

                            <div class="mx-2 mb-3">
                                <label for="password" class="form-label">Password</label>
                                <input type="password" class="form-control" id="password" v-model="formData.password" required />
                            </div>

                            <div class="mx-2 mb-3 text-center">
                                <button class="btn btn-primary w-100" type="submit">Login</button>
                            </div>
                        </form>

                        <div class="text-center text-muted small my-2">— OR —</div>

                        <!-- Google Sign-In Button -->
                        <div class="d-flex justify-content-center my-2">
                            <div id="google-login-btn"></div>
                        </div>

                        <p class="mx-auto text-center mt-3 mb-1">
                            Create an account. <router-link to="/register"><span>Register</span></router-link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    </div>    
    `,
    data: function () {
        return {
            formData: {
                email: "",
                password: ""
            },
            message: ""
        };
    },
    mounted: function () {
        this.initGoogleButton();
    },
    methods: {
        completeAuthSession: function (data) {
            localStorage.setItem('auth-token', data['auth-token']);
            localStorage.setItem('user-name', data.user_name);
            localStorage.setItem('user_id', data.id);
            const role = data.roles.includes('Admin') ? 'Admin' : 'User';
            this.$store.commit("login", role);

            this.$nextTick(() => {
                if (data.roles.includes('Admin')) {
                    this.$router.push('/admin');
                } else {
                    this.$router.push('/user');
                }
            });
        },
        loginUser: function () {
            this.message = "";
            fetch('/api/login', {
                method: 'POST',
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(this.formData)
            })
                .then(response => response.json())
                .then(data => {
                    if (data['auth-token']) {
                        this.completeAuthSession(data);
                    } else {
                        this.message = data.message;
                    }
                })
                .catch(() => {
                    this.message = "Network error during login.";
                });
        },
        initGoogleButton: function () {
            if (window.google && window.google.accounts) {
                window.google.accounts.id.initialize({
                    client_id: "160327940341-6e96j9qum4s55qufpof0k42rf0n1sj7h.apps.googleusercontent.com",
                    callback: this.handleGoogleCredential
                });
                window.google.accounts.id.renderButton(
                    document.getElementById("google-login-btn"),
                    { theme: "outline", size: "large", width: 255, text: "signin_with" }
                );
            } else {
                setTimeout(this.initGoogleButton, 200);
            }
        },
        handleGoogleCredential: async function (response) {
            this.message = "";
            try {
                const res = await fetch('/api/auth/google', {
                    method: 'POST',
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ credential: response.credential })
                });
                const data = await res.json();

                if (res.ok && data['auth-token']) {
                    this.completeAuthSession(data);
                } else {
                    this.message = data.message || "Google sign-in failed.";
                }
            } catch (err) {
                this.message = "Network error during Google sign-in.";
            }
        }
    }
};
