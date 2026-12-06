import Home from "./components/Home.js"
import Login from "./components/Login.js"
import Register from "./components/Register.js"
import User from "./components/User.js"
import Admin from "./components/Admin.js"
import AdminUsers from "./components/AdminUsers.js"
import UserSummary from "./components/UserSummary.js"
import AdminSummary from "./components/AdminSummary.js"




const store = new Vuex.Store({
  state: {
    isAuthenticated: !!localStorage.getItem("auth-token"),
    role: localStorage.getItem("role") || null
  },
  getters: {
    isAuthenticated: state => state.isAuthenticated,
    isAdmin: state => state.role === "Admin",
    isUser: state => state.role === "User"
  },
  mutations: {
    login(state, role) {
      state.isAuthenticated = true;
      state.role = role;
      localStorage.setItem("role", role);
    },
    logout(state) {
      state.isAuthenticated = false;
      state.role = null;
      localStorage.removeItem("auth-token");
      localStorage.removeItem("role");
      localStorage.removeItem("user-name");
    }
  }
});



const routes = [
    {path: '/', component: Home},
    {path: '/login', component: Login},
    {path: '/register', component: Register},
    {path: '/user', component : User}, 
    {path: '/admin', component : Admin},
    { path: '/admin/users', component: AdminUsers },
    { path: '/user/summary', component: UserSummary },
    { path: '/admin/summary', component: AdminSummary }
]

const router = new VueRouter({
    routes, // routes : routes
})

router.beforeEach((to, from, next) => {
  const isAuthenticated = store.getters.isAuthenticated;
  const isAdmin = store.getters.isAdmin;
  const isUser = store.getters.isUser;

  if (to.path.startsWith("/admin")) {
    if (!isAuthenticated) {
      alert("Please login to access Admin page.");
      next("/login");
    } else if (!isAdmin) {
      alert("Access Denied. Admins only.");
      next("/login");
    } else {
      next();
    }
  } else if (to.path.startsWith("/user")) {
    if (!isAuthenticated) {
      alert("Please login to access User page.");
      next("/login");
    } else if (!isUser) {
      alert("Access Denied. Users only.");
      next("/login");
      
    } else {
      next();
    }
  } else {
    next(); // allow all others
  }
});


const app = new Vue({
    el : "#app",
    template : `<div>
                    <router-view></router-view>
                </div>
    
    ` ,
    store, 
    router, // router : router 
    

})