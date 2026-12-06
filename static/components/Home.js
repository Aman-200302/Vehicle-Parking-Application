export default {
    name: "Home",
    template: `
    <div>
        <div class="navbar navbar-light bg-light">
            <router-link to="/" class="btn my-2 mx-1 text-left">🚗 Vehicle Parking App</router-link>
        </div>
        <div class="container mt-5">
            <div class="row justify-content-center">
                <div class="col-md-8">
                    <div class="card shadow-lg">
                        <div class="card-body text-center">
                            <h1 class="display-4 mb-3 text-primary">Welcome to Smart Parking System</h1>
                            <p class="lead mb-4">
                                Effortlessly find, reserve, and manage your parking spots. 
                                Enjoy a seamless experience for both users and admins.
                            </p>
                            <div class="d-flex justify-content-center gap-3">
                                <router-link to="/login" class="btn btn-outline-primary btn-lg">
                                    Login
                                </router-link>
                                <router-link to="/register" class="btn btn-outline-success btn-lg">
                                    Register
                                </router-link>
                            </div>
                        </div>
                    </div>
                    
                </div>
            </div>
        </div>
    </div>    
    `
}