export default {
    template: `
    <div>
      <div class="navbar navbar-light bg-light">
        <router-link to="/" class="btn my-2 mx-1 text-left">🚗 Vehicle Parking App</router-link>
      </div>

      <div class="row border">
        <div class="col" style="height: 750px;">
          <div class="border mx-auto mt-5 shadow-lg px-4 py-3" style="height: auto; width: 340px;">
            <div class="bg-light text-primary py-1 mb-3">
              <h2 class="text-center my-1">{{ otpSent ? 'Verify Email' : 'Registration Form' }}</h2>
            </div>

            <!-- Inline Feedback Alert -->
            <div v-if="statusMessage" :class="['alert py-2 px-3 small', isError ? 'alert-danger' : 'alert-success']" role="alert">
              {{ statusMessage }}
            </div>

            <!-- STEP 1: Registration Details -->
            <form v-if="!otpSent" @submit.prevent="requestOtp" ref="registrationForm">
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

              <p class="mx-auto text-center">Already have an account? <router-link to="/login"><span>Login</span></router-link></p>

              <div class="mx-2 mb-2 text-center">
                <button class="btn btn-primary w-100" type="submit" :disabled="loading">
                  {{ loading ? 'Sending OTP...' : 'Send OTP' }}
                </button>
              </div>
            </form>

            <!-- STEP 2: OTP Verification -->
            <form v-else @submit.prevent="verifyOtp">
              <p class="small text-muted text-center mb-3">
                Enter the 6-digit code sent to <strong>{{ formData.email }}</strong>
              </p>

              <div class="mx-2 mb-3">
                <label for="otp" class="form-label">One-Time Password (OTP)</label>
                <input
                  type="text"
                  class="form-control text-center fw-bold"
                  style="letter-spacing: 6px; font-size: 1.2rem;"
                  id="otp"
                  v-model="otp"
                  maxlength="6"
                  pattern="[0-9]{6}"
                  placeholder="000000"
                  required
                  :disabled="loading"
                />
              </div>

              <div class="text-center small text-muted mb-3">
                <span v-if="secondsLeft > 0">Code expires in <strong>{{ formattedTimer }}</strong></span>
                <span v-else class="text-danger">OTP expired. Please resend.</span>
              </div>

              <div class="mx-2 mb-2 text-center">
                <button class="btn btn-success w-100 mb-2" type="submit" :disabled="loading || otp.length !== 6">
                  {{ loading ? 'Verifying...' : 'Verify & Register' }}
                </button>

                <button
                  type="button"
                  class="btn btn-outline-secondary btn-sm w-100 mb-2"
                  @click="requestOtp"
                  :disabled="loading || secondsLeft > 240"
                >
                  Resend OTP
                </button>

                <button type="button" class="btn btn-link btn-sm text-decoration-none" @click="resetStep" :disabled="loading">
                  ← Change email or details
                </button>
              </div>
            </form>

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
            otp: "",
            otpSent: false,
            loading: false,
            statusMessage: "",
            isError: false,
            secondsLeft: 0,
            timerId: null
        };
    },
    computed: {
        formattedTimer: function () {
            const mins = Math.floor(this.secondsLeft / 60);
            const secs = this.secondsLeft % 60;
            return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        }
    },
    methods: {
        startTimer: function (duration) {
            this.clearTimer();
            this.secondsLeft = duration || 300;
            this.timerId = setInterval(() => {
                if (this.secondsLeft > 0) {
                    this.secondsLeft -= 1;
                } else {
                    this.clearTimer();
                }
            }, 1000);
        },
        clearTimer: function () {
            if (this.timerId) {
                clearInterval(this.timerId);
                this.timerId = null;
            }
        },
        resetStep: function () {
            this.clearTimer();
            this.otpSent = false;
            this.otp = "";
            this.statusMessage = "";
            this.isError = false;
        },
        requestOtp: async function () {
            this.loading = true;
            this.statusMessage = "";
            this.isError = false;

            try {
                const response = await fetch('/api/register/request-otp', {
                    method: 'POST',
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(this.formData)
                });
                const data = await response.json();

                if (!response.ok) {
                    this.isError = true;
                    this.statusMessage = data.message || "Failed to send OTP.";
                    return;
                }

                this.otpSent = true;
                this.otp = "";
                this.statusMessage = data.message;
                this.startTimer(data.expires_in || 300);
            } catch (err) {
                this.isError = true;
                this.statusMessage = "Network error while requesting OTP.";
            } finally {
                this.loading = false;
            }
        },
        verifyOtp: async function () {
            this.loading = true;
            this.statusMessage = "";
            this.isError = false;

            try {
                const response = await fetch('/api/register/verify-otp', {
                    method: 'POST',
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        email: this.formData.email,
                        otp: this.otp
                    })
                });
                const data = await response.json();

                if (!response.ok) {
                    this.isError = true;
                    this.statusMessage = data.message || "OTP verification failed.";
                    if (response.status === 429) {
                        this.clearTimer();
                        this.secondsLeft = 0;
                    }
                    return;
                }

                this.clearTimer();
                alert(data.message);
                this.$router.push('/login');
            } catch (err) {
                this.isError = true;
                this.statusMessage = "Network error while verifying OTP.";
            } finally {
                this.loading = false;
            }
        }
    },
    beforeDestroy: function () {
        this.clearTimer();
    }
};
