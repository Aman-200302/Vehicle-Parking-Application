export default {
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
                    <div class="bg-light text-primary py-1 mb-3">
                        <h2 class="text-center my-1">Registration Form</h2>
                    </div>

                    <div v-if="statusMessage" :class="['alert py-2 px-3 small', isError ? 'alert-danger' : 'alert-success']" role="alert">
                        {{ statusMessage }}
                    </div>

                    <form @submit.prevent="addUser" ref="registrationForm">
                        <div class="mx-2 mb-3">
                            <label for="user_name" class="form-label">Username</label>
                            <input type="text" class="form-control" id="user_name" v-model="formData.user_name" required :disabled="loading" />
                        </div>

                        <div class="mx-2 mb-3">
                            <label for="email" class="form-label">Email address</label>
                            <input type="email" class="form-control" id="email" v-model="formData.email" required placeholder="name@example.com" :disabled="loading" />
                        </div>

                        <div class="mx-2 mb-3">
                            <label for="password" class="form-label">Password</label>
                            <input type="password" class="form-control" id="password" v-model="formData.password" required :disabled="loading" />
                        </div>

                        <div class="mx-2 mb-2 text-center">
                            <button class="btn btn-primary w-100" type="submit" :disabled="loading">
                                {{ loading ? 'Registering...' : 'Register' }}
                            </button>
                        </div>
                    </form>

                    <div class="text-center text-muted small my-2">— OR —</div>

                    <!-- Google Sign-Up Button -->
                    <div class="d-flex justify-content-center my-2">
                        <div id="google-register-btn"></div>
                    </div>

                    <p class="mx-auto text-center mt-3 mb-1">
                        Already have an account? <router-link to="/login"><span>Login</span></router-link>
                    </p>
                </div>
            </div>
        </div>
    </div>
    `,
    data: function () {
        return {
            formData: {
                email: "",
                password: "",
                user_name: ""
            },
            loading: false,
            statusMessage: "",
            isError: false
        };
    },
    mounted: function () {
        this.initGoogleButton();
    },
    methods: {
        addUser: async function () {
            this.loading = true;
            this.statusMessage = "";
            this.isError = false;

            try {
                const response = await fetch('/api/register', {
                    method: 'POST',
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(this.formData)
                });
                const data = await response.json();

                if (!response.ok) {
                    this.isError = true;
                    this.statusMessage = data.message || "Registration failed.";
                    return;
                }

                alert(data.message);
                this.$router.push('/login');
            } catch (err) {
                this.isError = true;
                this.statusMessage = "Network error during registration.";
            } finally {
                this.loading = false;
            }
        },
        initGoogleButton: function () {
            if (window.google && window.google.accounts) {
                window.google.accounts.id.initialize({
                    client_id: "160327940341-6e96j9qum4s55qufpof0k42rf0n1sj7h.apps.googleusercontent.com",
                    callback: this.handleGoogleCredential
                });
                window.google.accounts.id.renderButton(
                    document.getElementById("google-register-btn"),
                    { theme: "outline", size: "large", width: 255, text: "signup_with" }
                );
            } else {
                setTimeout(this.initGoogleButton, 200);
            }
        },
        handleGoogleCredential: async function (response) {
            this.statusMessage = "";
            this.isError = false;

            try {
                const res = await fetch('/api/auth/google', {
                    method: 'POST',
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ credential: response.credential })
                });
                const data = await res.json();

                if (res.ok && data['auth-token']) {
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
                } else {
                    this.isError = true;
                    this.statusMessage = data.message || "Google sign-up failed.";
                }
            } catch (err) {
                this.isError = true;
                this.statusMessage = "Network error during Google sign-up.";
            }
        }
    }
};
