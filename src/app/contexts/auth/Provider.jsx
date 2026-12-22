// Import Dependencies
import { useEffect, useReducer } from "react";
// import isObject from "lodash/isObject";
import PropTypes from "prop-types";
import isString from "lodash/isString";

// Local Imports
import { toast } from "sonner";
import axios from "utils/axios";
import { isTokenValid, setSession } from "utils/jwt";
import { AuthContext } from "./context";

// ----------------------------------------------------------------------

const initialState = {
  user: null,
  finyear: null,
  finfromdate: null,
  fintodate: null,
};

const reducerHandlers = {
  INITIALIZE: (state, action) => ({
    ...state,
    isAuthenticated: action.payload.isAuthenticated,
    isInitialized: true,
    user: action.payload.user ?? null,
  }),

  LOGIN_REQUEST: (state) => {
    return {
      ...state,
      isLoading: true,
    };
  },

  LOGIN_SUCCESS: (state, action) => {
    return {
      ...state,
      isAuthenticated: true,
      isLoading: false,
      user: action?.payload?.user ?? {},
      finyear: action?.payload?.finyear ?? state.finyear,
      finfromdate: action?.payload?.finfromdate ?? state.finfromdate,
      fintodate: action?.payload?.fintodate ?? state.fintodate,
    };
  },

  CHANGE_FINYEAR: (state, action) => ({
    ...state,
    finyear: action.payload.finyear,
    finfromdate: action.payload.finfromdate,
    fintodate: action.payload.fintodate,
  }),

  LOGIN_ERROR: (state, action) => {
    const errorMessage = action?.payload ?? "Login failed";

    return {
      ...state,
      errorMessage,
      isLoading: false,
    };
  },

  LOGOUT: (state) => ({
    ...state,
    isAuthenticated: false,
    user: null,
  }),
};
const reducer = (state, action) => {
  const handler = reducerHandlers[action.type];
  return handler ? handler(state, action) : state;
};

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    const init = async () => {
      try {
        const authToken = localStorage.getItem("authToken");

        if (authToken && isTokenValid(authToken)) {
          setSession(authToken);

          const userData = localStorage.getItem("user");
          let parsedUser = null;
          if (userData && userData !== "undefined" && userData !== "null") {
            try {
              parsedUser = JSON.parse(userData);
            } catch (err) {
              console.error("Invalid user data in localStorage", err);
              localStorage.removeItem("user");
            }
          }

          dispatch({
            type: "INITIALIZE",
            payload: {
              isAuthenticated: true,
              user: parsedUser,
            },
          });

          // Check for existing finyear in localStorage
          const savedFinYear = localStorage.getItem("finyear");
          if (savedFinYear) {
            const { getFinYearDates } = await import("utils/financialYear");
            const { finfromdate, fintodate } = getFinYearDates(savedFinYear);
            dispatch({
              type: "CHANGE_FINYEAR",
              payload: { finyear: savedFinYear, finfromdate, fintodate },
            });
          }
        } else {
          dispatch({
            type: "INITIALIZE",
            payload: {
              isAuthenticated: false,
              user: null,
            },
          });
        }
      } catch (err) {
        console.error(err);
        dispatch({
          type: "INITIALIZE",
          payload: {
            isAuthenticated: false,
            user: null,
          },
        });
      }
    };

    init();
  }, []);

  // 07-Dec-2026: permission changes take effect without logging out and in again.
  // On tab focus / every 3 minutes (at most once a minute) ask the server for the current permissions;
  // if they changed it returns a fresh token -> store it, update userPermissions, rebuild the sidebar.
  useEffect(() => {
    if (!state.isAuthenticated) return undefined;
    let last = 0;
    let busy = false;
    const check = async () => {
      const now = Date.now();
      if (busy || now - last < 60000 || !localStorage.getItem("authToken")) return;
      busy = true;
      last = now;
      try {
        const res = await axios.get("/my-permissions");
        const d = res?.data || {};
        if (d.changed && isString(d.token) && d.token.trim() !== "" && isString(d.permissions)) {
          setSession(d.token);
          localStorage.setItem("userPermissions", JSON.stringify(d.permissions));
          window.dispatchEvent(new Event("dashboard-layout-changed"));
          window.dispatchEvent(new Event("permissions-updated"));
          toast.success("Your access has been updated");
        }
      } catch {
        // route not available / offline: keep the current permissions (same as before)
      } finally {
        busy = false;
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(check, 3 * 60 * 1000);
    check();
    return () => {
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, [state.isAuthenticated]);

  // ✅ Login function
  // This function handles user login, updates the context state, and manages local storage.
  const login = async ({ username, password, finyear }) => {
    dispatch({ type: "LOGIN_REQUEST" });

    try {
      const formData = new FormData();
      formData.append("username", username);
      formData.append("password", password);
      formData.append("finyear", finyear);
      const response = await axios.post("/login", formData);

      const { token, permissions, user } = response.data;

      if (!isString(token)) {
        throw new Error("Invalid token received");
      }

      // Save token
      // localStorage.setItem("authToken", token);
      // localStorage.setItem("userPermissions", JSON.stringify(permissions));
      // if (user && typeof user === "object") {
      //     localStorage.setItem("user", JSON.stringify(user));
      //   } else {
      //     localStorage.removeItem("user"); // 🧹 fallback
      //   }
      // Save token
      setSession(token);

      // Save permissions
      localStorage.setItem("userPermissions", JSON.stringify(permissions));

      // Decode token payload to get userId
      const payload = JSON.parse(atob(token.split(".")[1]));
      const userId = payload.sub;
      // console.log(userId);

      // Save userId in localStorage
      localStorage.setItem("userId", userId);
      // 05-Dec-2026: forget the previous login's dashboard layout so the sidebar (MIS link) is decided for THIS user.
      localStorage.removeItem("dashboardLayout");

      // If you already have user object
      if (user && typeof user === "object") {
        localStorage.setItem("user", JSON.stringify(user));
      } else {
        localStorage.removeItem("user"); // fallback
      }

      // console.log("✅ User data from API:", user);

      // ✅ Use actual user from response
      const { getFinYearDates } = await import("utils/financialYear");
      const dates = getFinYearDates(finyear);
      localStorage.setItem("finyear", finyear);

      dispatch({
        type: "LOGIN_SUCCESS",
        payload: {
          user,
          finyear,
          ...dates,
        },
      });
    } catch (err) {
      dispatch({
        type: "LOGIN_ERROR",
        payload: err?.error || err?.message || err?.response?.data?.error || err?.response?.data?.message || (typeof err === 'string' ? err : "Login failed")
      });

      throw err;
    }
  };

  const logout = async () => {
    try {
      await axios.post("/logout");
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      setSession(null);
      localStorage.removeItem("authToken");
      localStorage.removeItem("userPermissions");
      localStorage.removeItem("user");
      localStorage.removeItem("finyear");
      localStorage.removeItem("userId");
      localStorage.removeItem("dashboardLayout");
      window.history.replaceState({}, document.title, "/login"); // ✅ Clean URL BEFORE AuthGuard can read stale path
      dispatch({ type: "LOGOUT" }); // ✅ Now logout from context

      // ✅ Reload the app to prevent stale route re-capture
      // window.location.href = "/login?redirect="; // final clean reset
    }
  };

  const changeFinYear = async (finyear) => {
    try {
      const formData = new FormData();
      formData.append("finyear", finyear);

      // Call the new endpoint
      const response = await axios.post("/change-finyear", formData);
      const { token, finfromdate, fintodate, permissions } = response.data;

      if (token) {
        // 1. Update Session (Axios headers)
        setSession(token);
        // 2. Update LocalStorage
        localStorage.setItem("authToken", token);
        localStorage.setItem("finyear", finyear);
        if (permissions) {
          localStorage.setItem("userPermissions", JSON.stringify(permissions));
        }

        // 3. Update State
        dispatch({
          type: "CHANGE_FINYEAR",
          payload: { finyear, finfromdate, fintodate },
        });

        // 4. Forced Reload to refresh all dashboard data/widgets
        window.location.reload();
      }
    } catch (err) {
      console.error("Failed to set financial year:", err);
      toast.error("Failed to update Financial Year");
    }
  };

  if (!children) {
    return null;
  }

  return (
    <AuthContext
      value={{
        ...state,
        login,
        logout,
        changeFinYear,
      }}
    >
      {children}
    </AuthContext>
  );
}

AuthProvider.propTypes = {
  children: PropTypes.node,
};
