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
      <router-link to="/admin" class="btn btn-primary btn-sm">Home</router-link>
      <router-link to="/admin/users" class="btn btn-outline-secondary btn-sm">Users</router-link>
      <router-link to="/admin/summary" class="btn btn-outline-secondary btn-sm">Summary</router-link>
      <button class="btn btn-outline-danger btn-sm" @click="logout">Logout</button>
    </div>
  </nav>

  <!-- Spot Details Modal -->
  <div class="modal fade" id="spotModal" tabindex="-1" aria-labelledby="spotModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-dialog-centered">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="spotModalLabel">Spot Details</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body" v-if="selectedSpot.status === 'O'">
          <p class="mb-2"><strong>Reservation ID:</strong> {{ selectedSpotDetails.id }}</p>
          <p class="mb-2"><strong>User:</strong> {{ selectedSpotDetails.user_name }}</p>
          <p class="mb-2"><strong>Start Time:</strong> {{ selectedSpotDetails.parking_timestamp }}</p>
          <p class="mb-0"><strong>Expected Leave:</strong> {{ selectedSpotDetails.leaving_timestamp || "Still Occupied" }}</p>
        </div>
        <div class="modal-body" v-else>
          <p class="mb-0 text-success fw-medium">This spot is available for parking.</p>
        </div>
      </div>
    </div>
  </div>

  <!-- Main Content -->
  <div class="container">
    <!-- Top Header & Action Bar -->
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 pb-2 border-bottom">
      <div>
        <h4 class="mb-0 fw-bold">Hello, {{ user_name }}</h4>
        <small class="text-muted">Manage Parking Lots and Spots</small>
      </div>

      <div class="d-flex align-items-center gap-3">
        <!-- Status Legend -->
        <div class="d-none d-sm-flex align-items-center gap-2 small">
          <span class="badge bg-success">A</span> <span class="text-muted">Available</span>
          <span class="badge bg-danger ms-1">O</span> <span class="text-muted">Occupied</span>
        </div>

        <button class="btn btn-primary" @click="showCreateForm">
          + Add New Parking Lot
        </button>
      </div>
    </div>

    <div class="row g-3">
      <!-- Parking Lots Section -->
      <div :class="showForm ? 'col-md-8' : 'col-md-12'" style="max-height: 70vh; overflow-y: auto;">
        <div v-if="parkingLots.length === 0" class="alert alert-info text-center">
          No parking lots available. Click <strong>"+ Add New Parking Lot"</strong> to create one.
        </div>

        <div v-else class="row g-3">
          <div
            v-for="lot in parkingLots"
            :key="lot.id"
            :class="showForm ? 'col-12' : 'col-md-6'"
          >
            <div class="card h-100 shadow-sm border-0">
              <div class="card-header d-flex justify-content-between align-items-center bg-white border-bottom text-capitalize py-2">
                <strong class="fs-6">{{ lot.name }}</strong>
                <div class="d-flex gap-1">
                  <button class="btn btn-sm btn-outline-warning text-dark" @click="editLot(lot)">Update</button>
                  <button class="btn btn-sm btn-outline-danger" @click="deleteLot(lot.id)">Delete</button>
                </div>
              </div>

              <div class="card-body">
                <p class="mb-1"><strong>Address:</strong> {{ lot.address }}</p>
                <p class="mb-1"><strong>Pin Code:</strong> {{ lot.pin_code }}</p>
                <p class="mb-1"><strong>Price:</strong> ₹{{ lot.price }}/hr</p>
                <p class="mb-2"><strong>Total Spots:</strong> {{ lot.number_of_spots }}</p>

                <!-- Spot Mini Cards -->
                <div class="d-flex flex-wrap gap-1 pt-2 border-top">
                  <button
                    v-for="(spot, index) in lot.spots"
                    :key="spot.id"
                    class="btn btn-sm text-white"
                    :class="spot.status === 'O' ? 'btn-danger' : 'btn-success'"
                    @click="editSpot(spot, lot.id)"
                  >
                    Spot {{ index + 1 }} - {{ spot.status }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Form Section -->
      <div v-if="showForm" class="col-md-4">
        <div class="card shadow-sm border-0 sticky-top" style="top: 1rem;">
          <div class="card-header d-flex justify-content-between align-items-center bg-white fw-bold">
            <span>{{ form.id ? "Update Lot" : "Add New Parking Lot" }}</span>
            <button class="btn-close" @click="hideForm" aria-label="Close"></button>
          </div>
          <div class="card-body">
            <div class="mb-2">
              <label class="form-label small fw-semibold mb-1">Name</label>
              <input v-model="form.name" type="text" class="form-control form-control-sm" required>
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold mb-1">Total Spots</label>
              <input v-model="form.number_of_spots" type="number" class="form-control form-control-sm" required>
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold mb-1">Address</label>
              <input v-model="form.address" type="text" class="form-control form-control-sm" required>
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold mb-1">Pin Code</label>
              <input v-model="form.pin_code" type="text" class="form-control form-control-sm" required>
            </div>
            <div class="mb-3">
              <label class="form-label small fw-semibold mb-1">Price (₹/hr)</label>
              <input v-model="form.price" type="number" class="form-control form-control-sm" required>
            </div>
            <button class="btn btn-success w-100" @click="submitForm">
              {{ form.id ? "Update Lot" : "Create Lot" }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>
`,
  data() {
    return {
      user_name: localStorage.getItem("user-name"),
      parkingLots: [],
      showForm: false,
      selectedSpot: {},
      selectedSpotDetails: {},
      form: {
        id: null,
        name: "",
        address: "",
        pin_code: "",
        price: "",
        number_of_spots: 0,
      },
    };
  },
  methods: {
    showCreateForm() {
      this.form = {
        id: null,
        name: "",
        address: "",
        pin_code: "",
        price: "",
        number_of_spots: 0,
      };
      this.showForm = true;
    },
    editLot(lot) {
      console.log("Editing lot: ", lot);
      this.form = { ...lot };
      this.showForm = true;
    },
    hideForm() {
      this.showForm = false;
    },
    fetchParkingLots() {
      fetch("/admin/parkinglots", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Authentication-Token": localStorage.getItem("auth-token"),
        },
      })
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            // Fetch spots for each lot
            data.forEach((lot) => {
              fetch(`/admin/parkinglots/${lot.id}/spots`, {
                headers: {
                  "Content-Type": "application/json",
                  "Authentication-Token": localStorage.getItem("auth-token"),
                },
              })
                .then((res) => res.json())
                .then((spots) => {
                  lot.spots = spots;
                  this.$forceUpdate();
                });
            });
            this.parkingLots = data;
          }
        });
    },
    submitForm() {
      const url = this.form.id
        ? `/admin/parkinglots/${this.form.id}`
        : "/admin/parkinglots";

      const method = this.form.id ? "PUT" : "POST";

      fetch(url, {
        method: method,
        headers: {
          "Content-Type": "application/json",
          "Authentication-Token": localStorage.getItem("auth-token"),
        },
        body: JSON.stringify(this.form),
      }).then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          alert(data.message || "Failed to update lot");
          return;
        }

        this.form = {
          id: null,
          name: "",
          address: "",
          pin_code: "",
          price: "",
          number_of_spots: 0,
        };
        this.showForm = false;
        this.fetchParkingLots();
        this.hideForm();
      });
    },
    deleteLot(id) {
      if (
        this.parkingLots.some(
          (lot) =>
            lot.id === id && lot.spots.some((spot) => spot.status === "O"),
        )
      ) {
        alert("Cannot delete this parking lot as it has occupied spots.");
      } else {
        fetch(`/admin/parkinglots/${id}`, {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            "Authentication-Token": localStorage.getItem("auth-token"),
          },
        })
          .then((res) => res.json())
          .then(() => {
            this.fetchParkingLots();
          });
      }
    },
    editSpot(spot, lotId) {
      this.selectedSpot = { ...spot, lot_id: lotId };

      if (spot.status === "O") {
        // Fetch reservation details
        fetch(`/admin/spot/${spot.id}/reservation`, {
          headers: {
            "Content-Type": "application/json",
            "Authentication-Token": localStorage.getItem("auth-token"),
          },
        })
          .then((res) => res.json())
          .then((data) => {
            this.selectedSpotDetails = data;
            const modal = new bootstrap.Modal(
              document.getElementById("spotModal"),
            );
            modal.show();
          });
      } else {
        // For available spots
        this.selectedSpotDetails = {};
        const modal = new bootstrap.Modal(document.getElementById("spotModal"));
        modal.show();
      }
    },
    logout() {
      fetch("/api/logout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authentication-Token": localStorage.getItem("auth-token"),
        },
      }).then(() => {
        this.$router.push("/login");
      });
      localStorage.clear();
      console.log("User logged out successfully");
      this.$root.$store.commit("logout");
    },
  },
  mounted() {
    this.fetchParkingLots();

    //   setInterval(() => {
    //     this.fetchParkingLots();  // re-fetch data every 5 seconds
    //   }, 5000);
    // }
  },
};
