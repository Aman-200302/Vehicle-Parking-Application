export default {
  template: `
    <div>
      <div class="navbar navbar-expand-lg navbar-light bg-light border-bottom mb-4 px-4 shadow-sm justify-content-between">
        <router-link to="/admin" class="navbar-brand fw-bold">🚗 Vehicle Parking App</router-link>
        <div class="d-flex">
          <router-link to="/admin" class="btn btn-outline-primary mx-1">Home</router-link>
          <router-link to="/admin/users" class="btn btn-outline-info mx-1">Users</router-link>
          <button class="btn btn-outline-danger mx-1" @click="logout">Logout</button>
        </div>
      </div>

      <div class="container">
        <h3 class="mb-4">📊 Admin Summary</h3>
        <div class="row">
          <div class="col-md-3 mb-3">
            <div class="card bg-primary text-white text-center p-3">
              <h5>Total Lots</h5>
              <p class="display-6">{{ summary.total_lots }}</p>
            </div>
          </div>
          <div class="col-md-3 mb-3">
            <div class="card bg-warning text-dark text-center p-3">
              <h5>Total Spots</h5>
              <p class="display-6">{{ summary.total_spots }}</p>
            </div>
          </div>
          <div class="col-md-3 mb-3">
            <div class="card bg-info text-white text-center p-3">
              <h5>Total Reservations</h5>
              <p class="display-6">{{ summary.total_reservations }}</p>
            </div>
          </div>
          <div class="col-md-3 mb-3">
            <div class="card bg-success text-white text-center p-3">
              <h5>Revenue Collected</h5>
              <p class="display-6">₹{{ summary.revenue }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  data() {
    return {
      summary: {
        total_lots: 0,
        total_spots: 0,
        total_reservations: 0,
        revenue: 0
      }
    };
  },
  mounted() {
    this.loadSummary();
  },
  methods: {
    loadSummary() {
      fetch('/admin/summary', {
        headers: {
          "Content-Type": "application/json",
          "Authentication-Token": localStorage.getItem("auth-token")
        }
      })
        .then(res => res.json())
        .then(data => this.summary = data);
    },
    logout() {
      localStorage.clear();
      this.$router.push('/login');
    }
  }
}
