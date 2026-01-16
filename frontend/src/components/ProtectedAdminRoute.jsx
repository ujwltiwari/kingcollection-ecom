import { Navigate } from "react-router-dom";

const ProtectedAdminRoute = ({ children }) => {
  const userInfo = localStorage.getItem("userInfo");

  if (!userInfo) {
    return <Navigate to="/login" replace />;
  }

  const parsedUser = JSON.parse(userInfo);

  if (!parsedUser.token || parsedUser.role !== "admin") {
    localStorage.removeItem("userInfo");
    return <Navigate to="/login" replace />;
  }

  return children;
};

export default ProtectedAdminRoute;

