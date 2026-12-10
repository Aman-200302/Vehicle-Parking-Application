export default {
    name: "Home",
    template: `
    <div class="min-vh-100 d-flex flex-column" style="background-color: #f8fafc;">
        <!-- Top Navigation Bar -->
        <nav class="navbar navbar-light bg-white border-bottom shadow-sm py-3">
            <div class="container">
                <router-link to="/" class="navbar-brand fw-bold text-primary d-flex align-items-center gap-2 mb-0">
                    <span style="font-size: 1.35rem;">🚗</span>
                    <span>SmartPark</span>
                </router-link>

                <div class="d-flex align-items-center gap-2">
                    <template v-if="isLoggedIn">
                        <router-link :to="dashboardRoute" class="btn btn-primary px-3 fw-semibold">
                            Go to Dashboard →
                        </router-link>
                    </template>
                    <template v-else>
                        <router-link to="/login" class="btn btn-outline-primary px-3">
                            Login
                        </router-link>
                        <router-link to="/register" class="btn btn-primary px-3">
                            Register
                        </router-link>
                    </template>
                </div>
            </div>
        </nav>

        <!-- Hero Section -->
        <main class="container my-auto py-5">
            <div class="row justify-content-center">
                <div class="col-lg-9 col-xl-8">
                    <div class="card border-0 shadow-sm rounded-4 p-4 p-md-5 text-center bg-white">
                        <div class="mb-3">
                            <span class="badge rounded-pill bg-primary bg-opacity-10 text-primary px-3 py-2 fw-semibold">
                                Real-Time Spot Allocation & Automated Billing
                            </span>
                        </div>

                        <h1 class="display-5 fw-bold text-dark mb-3">
                            Park Smarter, <span class="text-primary">Zero Hassle.</span>
                        </h1>

                        <p class="lead text-muted mx-auto mb-4" style="max-width: 580px;">
                            Check live spot availability across parking lots, book in one click, 
                            and track your parking duration and receipts effortlessly.
                        </p>

                        <!-- Primary & Secondary Actions -->
                        <div class="d-flex flex-column flex-sm-row justify-content-center gap-3 mb-2">
                            <template v-if="isLoggedIn">
                                <router-link :to="dashboardRoute" class="btn btn-primary btn-lg px-4 shadow-sm">
                                    Open Your Dashboard →
                                </router-link>
                            </template>
                            <template v-else>
                                <router-link to="/login" class="btn btn-primary btn-lg px-4 shadow-sm">
                                    Sign In (Email or Google)
                                </router-link>
                                <router-link to="/register" class="btn btn-outline-secondary btn-lg px-4">
                                    Create New Account
                                </router-link>
                            </template>
                        </div>

                        <p v-if="!isLoggedIn" class="small text-muted mt-2 mb-0">
                            New drivers can sign up instantly using their Google account.
                        </p>
                    </div>

                    <!-- Feature Highlights Grid -->
                    <div class="row g-3 mt-4">
                        <div class="col-md-4">
                            <div class="card h-100 border-0 shadow-sm rounded-4 p-3 bg-white">
                                <div class="card-body">
                                    <div class="fs-3 mb-2">📍</div>
                                    <h5 class="fw-bold text-dark mb-1">Live Spot Tracking</h5>
                                    <p class="text-muted small mb-0">
                                        Browse nearby parking lots by PIN code and view real-time available vs. occupied spots before arriving.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div class="col-md-4">
                            <div class="card h-100 border-0 shadow-sm rounded-4 p-3 bg-white">
                                <div class="card-body">
                                    <div class="fs-3 mb-2">⏱️</div>
                                    <h5 class="fw-bold text-dark mb-1">Transparent Hourly Billing</h5>
                                    <p class="text-muted small mb-0">
                                        Automatic entry and exit timestamps calculate exact hourly parking charges upon spot release.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div class="col-md-4">
                            <div class="card h-100 border-0 shadow-sm rounded-4 p-3 bg-white">
                                <div class="card-body">
                                    <div class="fs-3 mb-2">📊</div>
                                    <h5 class="fw-bold text-dark mb-1">History & CSV Reports</h5>
                                    <p class="text-muted small mb-0">
                                        Review past sessions, visualize parking summaries, and export full reservation logs as CSV anytime.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>

        <!-- Minimal Footer -->
        <footer class="bg-white border-top py-3 mt-auto">
            <div class="container text-center text-muted small">
                🚗 Vehicle Parking Management System • Fast Reservation & Automated Lot Control
            </div>
        </footer>
    </div>
    `,
    computed: {
        isLoggedIn: function () {
            return Boolean(localStorage.getItem("auth-token"));
        },
        dashboardRoute: function () {
            if (this.$store && this.$store.state && this.$store.state.role === "Admin") {
                return "/admin";
            }
            return "/user";
        }
    }
};
