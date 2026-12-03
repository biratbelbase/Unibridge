export const verifySuperAdmin = (req, res, next) => {
  if (req.userRole !== "superadmin") {
    return res.status(403).json({
      success: false,
      message: "Forbidden - Superadmin access required",
    });
  }
  next();
};
