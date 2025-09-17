import User from "../models/User";

export const createDefaultAdmin = async (): Promise<void> => {
  try {
    // Check if admin already exists
    const existingAdmin = await User.findOne({ role: "admin" });

    if (existingAdmin) {
      console.log("Default admin user already exists");
      return;
    }

    // Create default admin user
    const adminUser = new User({
      fullName: "System Administrator",
      phone: "+919012345678",
      email: "admin@example.com",
      password: "Admin@1234",
      role: "admin",
      isPhoneVerified: true,
      address: {
        street: "123 Admin Street",
        city: "Mumbai",
        state: "MH",
        zip: "400001",
      },
    });

    await adminUser.save();
    console.log("Default admin user created successfully");
    console.log(
      "Admin credentials: Phone: +919012345678, Password: Admin@1234"
    );
  } catch (error) {
    console.error("Error creating default admin user:", error);
  }
};
