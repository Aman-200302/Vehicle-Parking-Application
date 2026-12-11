export default {
  template: `
  <div class="min-vh-100 bg-light pb-5">
  <!-- Navbar -->
  <nav class="navbar navbar-expand-lg navbar-light bg-white border-bottom shadow-sm mb-4 px-4">
    <router-link to="/" class="navbar-brand fw-bold text-primary d-flex align-items-center gap-2 mb-0">
                    <span style="font-size: 1.35rem;">🚗</span>
                    <span>SmartPark</span>
                </router-link>
    <div class="d-flex gap-2 ms-auto">
      <router-link to="/user" class="btn btn-primary btn-sm">Home</router-link>
      <router-link to="/user/summary" class="btn btn-outline-secondary btn-sm">Summary</router-link>
      <button class="btn btn-outline-danger btn-sm" @click="logout">Logout</button>
    </div>
  </nav>

  <!-- Main Content -->
  <div class="container">
    <!-- Top Header & Action Bar -->
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 pb-2 border-bottom">
      <div>
        <h4 class="mb-0 fw-bold">Hello, {{ user_name }}</h4>
        <small class="text-muted">Find and reserve your parking spot</small>
      </div>

      <button
        v-show="userAllReservations.length > 0"
        @click="csvExport"
        class="btn btn-outline-secondary btn-sm"
      >
        Download CSV
      </button>
    </div>

    <div class="row g-3">
      <!-- Parking Lots (col-8 when active reservation exists, col-12 otherwise) -->
      <div :class="userReservation.length > 0 ? 'col-md-8' : 'col-md-12'" style="max-height: 70vh; overflow-y: auto;">
        <div v-if="parkingLots.length === 0" class="alert alert-info text-center">
          No parking lots available at the moment.
        </div>

        <div v-else class="row g-3">
          <div
            v-for="lot in parkingLots"
            :key="lot.id"
            :class="userReservation.length > 0 ? 'col-12' : 'col-md-6'"
          >
            <div class="card h-100 shadow-sm border-0">
              <div class="card-header d-flex justify-content-between align-items-center bg-white border-bottom text-capitalize py-2">
                <strong class="fs-6">{{ lot.name }}</strong>
                <span class="badge bg-primary-subtle text-primary border border-primary-subtle">
                  ₹{{ lot.price }}/ hour
                </span>
              </div>

              <div class="card-body d-flex flex-column">
                <p class="mb-1"><strong>Address:</strong> {{ lot.address }}</p>
                <p class="mb-1"><strong>Pin Code:</strong> {{ lot.pin_code }}</p>
                <p class="mb-3">
                  <strong>Available Spots:</strong>
                  <span :class="lot.available_spots > 0 ? 'text-success fw-semibold' : 'text-danger fw-semibold'">
                    {{ lot.available_spots }}
                  </span>
                </p>

                <button
                  class="btn btn-sm btn-primary mt-auto w-100"
                  :disabled="lot.available_spots === 0"
                  @click="bookSpot(lot.id)"
                >
                  {{ lot.available_spots === 0 ? 'Full' : 'Book Spot' }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Current Reservation (col-4) -->
      <div class="col-md-4" v-if="userReservation.length > 0">
        <div class="card shadow-sm border-0 sticky-top" style="top: 1rem;">
          <div class="card-header d-flex justify-content-between align-items-center bg-white border-bottom fw-bold">
            <span>Your Reservations</span>
            <span class="badge bg-success-subtle text-success">Active</span>
          </div>

          <div style="max-height: 65vh; overflow-y: auto;">
            <template v-for="reservation in userReservation">
              <div
                v-if="reservation.leaving_timestamp === null"
                :key="reservation.id"
                class="card-body border-bottom"
              >
                <div class="mb-2">
                  <p class="mb-1 text-capitalize"><strong>Lot:</strong> {{ reservation.lot_name }}</p>
                  <p class="mb-1"><strong>Spot ID:</strong> {{ reservation.spot_id }}</p>
                  <p class="mb-1"><strong>From:</strong> {{ formatDate(reservation.parking_timestamp) }}</p>
                  <p class="mb-0">
                    <strong>Status:</strong>
                    <span class="badge bg-success ms-1">Active</span>
                  </p>
                </div>

                <button class="btn btn-danger btn-sm w-100 mt-2" @click="releaseSpot(reservation.id)">
                  Release Spot
                </button>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
  `,

  data() {
    return {
      parkingLots: [],
      userReservation: [],
      userAllReservations: [],
      user_name: localStorage.getItem("user-name"),
      fileId: "",
    };
  },

  methods: {
    logout() {
      localStorage.clear();
      this.$router.push("/login");
    },

    fetchLots() {
      fetch("/user/parkinglots", {
        method: "GET",
        headers: { "Authentication-Token": localStorage.getItem("auth-token") },
      })
        .then((res) => res.json())
        .then((data) => {
          this.parkingLots = []; //  Clear old data
          for (let lot of data) {
            if (lot.available_spots > 0) {
              this.parkingLots.push(lot);
            }
          }
          // console.log("Fetched parking lots:", data);
        });
    },

    fetchReservation() {
      fetch("/user/current_reservations", {
        method: "GET",
        headers: { "Authentication-Token": localStorage.getItem("auth-token") },
      })
        .then((res) => res.json())
        .then((data) => {
          console.log("Fetched user reservations:", data);
          if (Array.isArray(data)) {
            this.userReservation = data;
          } else {
            this.userReservation = [];
          }
        });
    },
    fetchAllReservation() {
      fetch("/user/history", {
        method: "GET",
        headers: { "Authentication-Token": localStorage.getItem("auth-token") },
      })
        .then((res) => res.json())
        .then((data) => {
          console.log("Fetched user reservations:", data);
          if (Array.isArray(data)) {
            this.userAllReservations = data;
          } else {
            this.userAllReservations = [];
          }
        });
    },

    bookSpot(lotId) {
      fetch(`/user/reserve/${lotId}`, {
        method: "POST",
        headers: { "Authentication-Token": localStorage.getItem("auth-token") },
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.message === "Spot reserved") {
            alert("Spot successfully reserved!");
            this.fetchReservation(); // Refresh current reservation
            this.fetchAllReservation(); // Refresh all reservations
            this.$router.go("/user");
          } else {
            alert(data.message || "Failed to reserve");
          }
        });
    },

    releaseSpot(reservationId) {
      fetch(`/user/release/${reservationId}`, {
        method: "POST",
        headers: { "Authentication-Token": localStorage.getItem("auth-token") },
      })
        .then((res) => res.json())
        .then((data) => {
          alert(`Released. Cost ₹${data.cost.toFixed(2)}`);
          this.userReservation = [];
          this.$router.go("/user");
        });
    },

    formatDate(dateStr) {
      return new Date(dateStr).toLocaleString();
    },
    csvExport() {
      fetch(`/api/export`, {
        method: "GET",
        headers: {
          "Authentication-Token": localStorage.getItem("auth-token"),
        },
      })
        .then((response) => {
          if (!response.ok) {
            throw new Error("Failed to Start CSV Export.");
          }
          return response.json();
        })
        .then((data) => {
          const fileId = data.id;
          this.fileId = fileId;

          const checkStatus = () => {
            fetch(`/api/csv_result/${fileId}`, {
              method: "GET",
              headers: {
                "Authentication-Token": localStorage.getItem("auth-token"),
              },
            })
              .then((response) => {
                if (response.status === 202) {
                  setTimeout(checkStatus, 1000);
                  return null;
                }
                if (!response.ok) {
                  throw new Error("CSV generation failed");
                }
                return response.blob();
              })
              .then((blob) => {
                if (!blob) return;
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `reservation_${Date.now()}.csv`;
                a.click();
                window.URL.revokeObjectURL(url);
              })
              .catch((err) => console.error(err));
          };

          checkStatus();
        })
        .catch((err) => console.error(err));
    },
  },

  mounted() {
    this.fetchLots();
    this.fetchReservation();
    this.fetchAllReservation();
  },
};
