import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
import { Eye, ArrowLeft, Calendar, TestTube, FlaskConical, Upload, Check, Mail, Send } from "lucide-react";
import logoImage from "../assets/logo.png";
import citasImage from "../assets/citas.jpg";
import examenesImage from "../assets/examenes.jpg";
import especialistasImage from "../assets/especialista.jpg";
import { ImageWithFallback } from "./figma/ImageWithFallback";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { useState, useEffect } from "react";
import { toast } from "sonner@2.0.3";
import { motion, AnimatePresence } from "motion/react";
import { Progress } from "./ui/progress";
import { SchedulingSection } from "./SchedulingSection";
import { login, registerUser, logout } from "../service/user.service"
import { personasAPI } from "../service/api";

interface LoginPageProps {
  onBack: () => void;
}

type ViewType = "login" | "registration" | "options" | "userTypeSelection" | "existingUserForm" | "citas" | "schedulingAppointment";

export function LoginPage({ onBack }: LoginPageProps) {
  const [currentView, setCurrentView] = useState<ViewType>("login");
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState("Iniciando proceso de agendamiento");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState(0);
  
  // Scheduling appointment states
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<string | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [formData, setFormData] = useState({
    documentType: "",
    documentNumber: "",
    firstName: "",
    lastName: "",
    birthDate: "",
    phone: "",
    address: ""
  });
  
  const [citasFormData, setCitasFormData] = useState({
    // Datos alineados con backend
    tipo_documento: "",
    numero_documento: "",
    nombres: "",
    apellidos: "",
    fecha_nacimiento: "",
    telefono: "",
    direccion: "",
    // Campos de servicio existentes en UI
    correoPaciente: "",
    sede: "",
    eps: "",
    especialidad: "",
    acompanante: "",
    archivos: null as File[] | null
  });

  // Credenciales de acceso
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");

  const [existingUserTipo, setExistingUserTipo] = useState("CC");
  const [existingUserCedula, setExistingUserCedula] = useState("");

  // Track which form sections are completed
  const [formSectionsCompleted, setFormSectionsCompleted] = useState({
    basicInfo: false,
    contactInfo: false,
    serviceInfo: false,
    filesUploaded: false
  });

  // Helper function to update progress
  const updateProgress = (increment: number, message: string) => {
    setProgress((prev) => Math.min(prev + increment, 100));
    setProgressMessage(message);
  };

  const handleBackClick = async () => {
    // Si estamos en el menú principal, cerrar sesión; si no, solo volver
    if (currentView === "options") {
      try {
        await logout();
      } catch (e) {
        // noop
      } finally {
        onBack();
      }
    } else {
      onBack();
    }
  };

  const handleSubmit = async(e: React.FormEvent) => {
    e.preventDefault();
    updateProgress(10, "Acceso exitoso al sistema");

    try {
      const auth = await login(correo, contrasena);

      if (auth == true) {
        setCurrentView("options");
      }
      if (auth == 'notRegister') {
        setCurrentView("registration");
      }
    } catch (err) {
      console.log("Error iniciando sesión");
    }
  };

  const handleRegistrationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Mapear a los nombres que espera el backend
      const payload = {
        tipo_documento: formData.documentType,
        numero_documento: formData.documentNumber,
        nombres: formData.firstName,
        apellidos: formData.lastName,
        fecha_nacimiento: formData.birthDate,
        telefono: formData.phone,
        direccion: formData.address || null
      };

      await registerUser(payload);
      toast.success("Registro completado correctamente");

      // Prefill datos en formulario de citas
      setCitasFormData({
        ...citasFormData,
        tipo_documento: payload.tipo_documento,
        numero_documento: payload.numero_documento,
        nombres: payload.nombres,
        apellidos: payload.apellidos,
        fecha_nacimiento: payload.fecha_nacimiento,
        telefono: payload.telefono,
        direccion: payload.direccion || "",
      });
      updateProgress(10, "Registro de empleado completado");
      toast.info("Registro completado. Redirigiendo al menú principal");
      setCurrentView("options");

      setFormData({
        documentType: "",
        documentNumber: "",
        firstName: "",
        lastName: "",
        birthDate: "",
        phone: "",
        address: ""
      });
    } catch (err) {
      toast.error("No se pudo completar el registro");
      console.error(err);
    }
  };

  const handleBackToLogin = () => {
    setCurrentView("login");
    setProgress(0);
    setProgressMessage("Iniciando proceso de agendamiento");
    setFormSectionsCompleted({
      basicInfo: false,
      contactInfo: false,
      serviceInfo: false,
      filesUploaded: false
    });
  };

  const handleOptionClick = (option: string) => {
    if (option === "Citas") {
      updateProgress(15, "Sección de citas seleccionada");
      setCurrentView("userTypeSelection");
    } else {
      updateProgress(5, `Sección ${option} consultada`);
      toast.success(`Has seleccionado: ${option}`);
    }
  };

  const handleUserTypeSelection = (type: "new" | "existing") => {
    if (type === "existing") {
      updateProgress(10, "Usuario antiguo seleccionado");
      setCurrentView("existingUserForm");
    } else {
      updateProgress(10, "Nuevo usuario seleccionado");
      setCurrentView("citas");
      toast.info("Por favor completa el formulario de citas");
    }
  };

  const handleExistingUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const numero = existingUserCedula.trim();
    if (!numero) {
      toast.error("Por favor ingresa un número de documento válido");
      return;
    }

    try {
      toast.loading("Buscando paciente...");
      const response = await personasAPI.getByDocumento(existingUserTipo, numero);
      toast.dismiss();

      const usuario = response.data.data;
      if (response.data.aviso) toast.warning(response.data.aviso);
      toast.success(`¡Paciente encontrado! ${usuario.nombres} ${usuario.apellidos}`);
      updateProgress(10, "Datos del paciente recuperados");
      setCitasFormData({
        ...citasFormData,
        tipo_documento: usuario.tipo_documento,
        numero_documento: usuario.numero_documento,
        nombres: usuario.nombres,
        apellidos: usuario.apellidos,
        fecha_nacimiento: usuario.fecha_nacimiento?.split("T")[0] || "",
        telefono: usuario.telefono || "",
        direccion: usuario.direccion || "",
        correoPaciente: usuario.correo || ""
      });
      setCurrentView("schedulingAppointment");
    } catch (error: any) {
      toast.dismiss();
      console.error("Error al buscar paciente:", error);

      if (error.response?.status === 404) {
        // No existe: ir al registro con el documento ya diligenciado
        if (error.response.data?.aviso) toast.warning(error.response.data.aviso);
        toast.info("No encontramos ese documento. Completa el registro del paciente.");
        setCitasFormData({ ...citasFormData, tipo_documento: existingUserTipo, numero_documento: numero });
        setCurrentView("citas");
      } else {
        toast.error("Error al buscar el usuario. Por favor intenta de nuevo.");
      }
    }
  };

  const handleCitasSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!citasFormData.tipo_documento) {
      toast.error("Selecciona el tipo de documento");
      return;
    }
    setIsSubmitting(true);
    setSubmitProgress(0);

    try {
      toast.loading("Guardando datos del paciente...");
      
      // Paso 1: Buscar o crear el paciente
      let pacienteId;
      
      try {
        const pacienteResponse = await personasAPI.getByDocumento(citasFormData.tipo_documento, citasFormData.numero_documento);
        
        if (pacienteResponse.data.success && pacienteResponse.data.data) {
          // Paciente existe, usar su ID
          pacienteId = pacienteResponse.data.data.id_persona;
          toast.info("Paciente encontrado en el sistema");
        }
      } catch (err: any) {
        // Paciente no existe, crear uno nuevo
        if (err.response?.status === 404) {
          toast.loading("Creando nuevo paciente...");
          const nuevoPaciente = await personasAPI.create({
            tipo_documento: citasFormData.tipo_documento,
            numero_documento: citasFormData.numero_documento,
            nombres: citasFormData.nombres,
            apellidos: citasFormData.apellidos,
            fecha_nacimiento: citasFormData.fecha_nacimiento,
            telefono: citasFormData.telefono,
            direccion: citasFormData.direccion,
            correo: citasFormData.correoPaciente
          });
          
          if (nuevoPaciente.data.success && nuevoPaciente.data.data) {
            pacienteId = nuevoPaciente.data.data.id_persona;
            toast.success("Paciente creado exitosamente");
          }
        }
      }
      
      if (!pacienteId) {
        toast.dismiss();
        toast.error("No se pudo crear o encontrar el paciente");
        setIsSubmitting(false);
        return;
      }
      
      // Si llegamos aquí, el paciente se guardó exitosamente (200)
      toast.dismiss();
      toast.success("Datos guardados correctamente. Ahora agenda la cita.");
      updateProgress(10, "Paciente registrado. Agendando cita...");
      setIsSubmitting(false);
      setCurrentView("schedulingAppointment");
      
    } catch (error: any) {
      toast.dismiss();
      setIsSubmitting(false);
      console.error("Error al guardar datos del paciente:", error);
      toast.error(error.response?.data?.message || "Error al guardar los datos del paciente. Por favor intenta de nuevo.");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setCitasFormData({...citasFormData, archivos: Array.from(e.target.files)});
      if (!formSectionsCompleted.filesUploaded) {
        updateProgress(5, "Archivos adjuntados correctamente");
        setFormSectionsCompleted({...formSectionsCompleted, filesUploaded: true});
      }
    }
  };

  // Check form sections completion
  useEffect(() => {
    if (currentView === "citas") {
      // Check basic info
      const basicInfoComplete = citasFormData.nombres && 
        citasFormData.apellidos && citasFormData.tipo_documento && citasFormData.numero_documento;
      
      if (basicInfoComplete && !formSectionsCompleted.basicInfo) {
        updateProgress(10, "Información básica del paciente completada");
        setFormSectionsCompleted({...formSectionsCompleted, basicInfo: true});
      }

      // Check contact info
      const contactInfoComplete = citasFormData.correoPaciente && citasFormData.telefono;
      
      if (contactInfoComplete && !formSectionsCompleted.contactInfo && formSectionsCompleted.basicInfo) {
        updateProgress(10, "Información de contacto completada");
        setFormSectionsCompleted({...formSectionsCompleted, contactInfo: true});
      }

      // Check service info
      const serviceInfoComplete = citasFormData.sede && citasFormData.eps && 
        citasFormData.especialidad && citasFormData.acompanante;
      
      if (serviceInfoComplete && !formSectionsCompleted.serviceInfo && formSectionsCompleted.contactInfo) {
        updateProgress(10, "Información del servicio completada");
        setFormSectionsCompleted({...formSectionsCompleted, serviceInfo: true});
      }
    }
  }, [citasFormData, currentView]);

  return (
    <div className="min-h-screen bg-white relative overflow-hidden">
      {/* Decorative background elements - eye inspired */}
      <div className="absolute top-20 right-20 w-96 h-96 bg-[#01EDDF]/5 rounded-full blur-3xl"></div>
      <div className="absolute bottom-20 left-20 w-[500px] h-[500px] bg-[#03D4D9]/5 rounded-full blur-3xl"></div>
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#01EDDF]/3 rounded-full blur-3xl"></div>
      
      {/* Decorative curves */}
      <svg className="absolute top-0 left-0 w-full h-full opacity-5" xmlns="http://www.w3.org/2000/svg">
        <path d="M0,200 Q400,100 800,200 T1600,200" fill="none" stroke="#03D4D9" strokeWidth="2"/>
        <path d="M0,400 Q400,300 800,400 T1600,400" fill="none" stroke="#03D4D9" strokeWidth="2"/>
        <path d="M0,600 Q400,500 800,600 T1600,600" fill="none" stroke="#03D4D9" strokeWidth="2"/>
      </svg>

      {/* Back button */}


      {/* Main content */}
      <div className="relative min-h-screen flex items-center justify-center px-4 py-12">
        <AnimatePresence mode="wait">
          {currentView === "login" && (
            // Login Card
            <motion.div
              key="login"
              initial={{ x: 0, opacity: 1 }}
              exit={{ x: -100, opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-10"
            >
              {/* Logo */}
              <div className="flex justify-center mb-8">
                <img 
                  src={logoImage} 
                  alt="Cárdenas Visión" 
                  className="h-24 w-auto"
                />
              </div>

              {/* Title */}
              <div className="text-center mb-10">
                <h1 className="text-gray-800 mb-3">Portal de Empleados</h1>
                <p className="text-gray-600">Ingresa tus credenciales para acceder al sistema</p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="correo" className="text-gray-700">Correo</Label>
                  <Input 
                    id="correo"
                    type="email"
                    placeholder="Ingresa tu correo"
                    className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-gray-700">Contraseña</Label>
                  <Input 
                    id="password"
                    type="password"
                    placeholder="Ingresa tu contraseña"
                    className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                    value={contrasena}
                    onChange={(e) => setContrasena(e.target.value)}
                    required
                  />
                </div>

                <Button 
                  type="submit"
                  className="w-full h-12 bg-gradient-to-r from-[#01EDDF] to-[#03D4D9] hover:from-[#03D4D9] hover:to-[#01EDDF] text-white rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl"
                >
                  Acceder
                </Button>

                <button
                  type="button"
                  className="w-full text-sm text-[#03D4D9] hover:text-[#01EDDF] transition-colors"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </form>

              {/* Footer */}
              <div className="mt-10 pt-8 border-t border-gray-100 text-center">
                <p className="text-xs text-gray-500">
                  © 2025 Cárdenas Visión - Clínica de Oftalmología y Optometría
                </p>
              </div>
            </motion.div>
          )}

          {currentView === "registration" && (
            // Registration Card
            <motion.div
              key="registration"
              initial={{ x: 100, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -100, opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-10"
            >
              {/* Logo */}
              <div className="flex justify-center mb-8">
                <img 
                  src={logoImage} 
                  alt="Cárdenas Visión" 
                  className="h-20 w-auto"
                />
              </div>

              {/* Title */}
              <div className="text-center mb-8">
                <h1 className="text-[#03D4D9] mb-2">Completa tu registro</h1>
                <p className="text-[#666666] text-sm">Este paso solo es necesario una vez para los nuevos usuarios.</p>
              </div>

              {/* Registration Form */}
              <form onSubmit={handleRegistrationSubmit} className="space-y-4">
                {/* Tipo de documento */}
                <div className="space-y-2">
                  <Label htmlFor="documentType" className="text-gray-700">Tipo de documento</Label>
                  <Select 
                    value={formData.documentType} 
                    onValueChange={(value) => setFormData({...formData, documentType: value})}
                    required
                  >
                    <SelectTrigger className="h-11 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-lg">
                      <SelectValue placeholder="Selecciona el tipo de documento" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CC">C.C. - Cédula de Ciudadanía</SelectItem>
                      <SelectItem value="TI">T.I. - Tarjeta de Identidad</SelectItem>
                      <SelectItem value="RC">R.C. - Registro Civil</SelectItem>
                      <SelectItem value="CE">C.E. - Cédula de Extranjería</SelectItem>
                      <SelectItem value="PAS">PAS - Pasaporte</SelectItem>
                      <SelectItem value="PPT">PPT - Permiso de Protección Temporal</SelectItem>
                      <SelectItem value="NIT">NIT - Número de Identificación Tributaria</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Número de documento */}
                <div className="space-y-2">
                  <Label htmlFor="documentNumber" className="text-gray-700">Número de documento</Label>
                  <Input 
                    id="documentNumber"
                    type="text"
                    placeholder="Ingresa tu número de documento"
                    className="h-11 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-lg"
                    value={formData.documentNumber}
                    onChange={(e) => setFormData({...formData, documentNumber: e.target.value})}
                    required
                  />
                </div>

                {/* Nombre */}
                <div className="space-y-2">
                  <Label htmlFor="firstName" className="text-gray-700">Nombre</Label>
                  <Input 
                    id="firstName"
                    type="text"
                    placeholder="Ingresa tu nombre"
                    className="h-11 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-lg"
                    value={formData.firstName}
                    onChange={(e) => setFormData({...formData, firstName: e.target.value})}
                    required
                  />
                </div>

                {/* Apellido */}
                <div className="space-y-2">
                  <Label htmlFor="lastName" className="text-gray-700">Apellido</Label>
                  <Input 
                    id="lastName"
                    type="text"
                    placeholder="Ingresa tu apellido"
                    className="h-11 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-lg"
                    value={formData.lastName}
                    onChange={(e) => setFormData({...formData, lastName: e.target.value})}
                    required
                  />
                </div>

                {/* Fecha de nacimiento */}
                <div className="space-y-2">
                  <Label htmlFor="birthDate" className="text-gray-700">Fecha de nacimiento</Label>
                  <Input 
                    id="birthDate"
                    type="date"
                    className="h-11 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-lg"
                    value={formData.birthDate}
                    onChange={(e) => setFormData({...formData, birthDate: e.target.value})}
                    required
                  />
                </div>

                {/* Número de teléfono */}
                <div className="space-y-2">
                  <Label htmlFor="phone" className="text-gray-700">Número de teléfono</Label>
                  <Input 
                    id="phone"
                    type="tel"
                    placeholder="Ingresa tu número de teléfono"
                    className="h-11 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-lg"
                    value={formData.phone}
                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                    required
                  />
                </div>

                {/* Dirección (opcional) */}
                <div className="space-y-2">
                  <Label htmlFor="address" className="text-gray-700">Dirección (opcional)</Label>
                  <Input 
                    id="address"
                    type="text"
                    placeholder="Ingresa tu dirección"
                    className="h-11 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-lg"
                    value={formData.address}
                    onChange={(e) => setFormData({...formData, address: e.target.value})}
                  />
                </div>

                {/* Botones */}
                <div className="flex gap-3 pt-4">
                  <Button 
                    type="submit"
                    className="flex-1 h-11 bg-[#03D4D9] hover:bg-[#01EDDF] text-white rounded-lg transition-colors"
                  >
                    Enviar
                  </Button>
                  <Button 
                    type="button"
                    onClick={handleBackToLogin}
                    variant="outline"
                    className="flex-1 h-11 border-[#03D4D9] text-[#03D4D9] hover:bg-[#03D4D9]/10 rounded-lg transition-colors"
                  >
                    Cancelar
                  </Button>
                </div>
              </form>

              {/* Footer */}
              <div className="mt-8 pt-6 border-t border-gray-100 text-center">
                <p className="text-xs text-gray-500">
                  © 2025 Cárdenas Visión - Clínica de Oftalmología y Optometría
                </p>
              </div>
            </motion.div>
          )}

          {currentView === "options" && (
            // Options Selection Screen
            <>
              {/* Navbar - Full Width */}
              <nav className="fixed top-0 left-0 right-0 bg-white shadow-sm z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex justify-between items-center h-20">
                    {/* Logo */}
                    <div className="flex-shrink-0">
                      <img 
                        src={logoImage} 
                        alt="Cárdenas Visión" 
                        className="h-16 w-auto"
                      />
                    </div>

                    {/* Navigation Links */}
                    <div className="hidden md:flex items-center space-x-8">
                      <a href="#inicio" className="text-gray-700 hover:text-[#03D4D9] transition-colors">
                        Inicio
                      </a>
                    </div>

                    {/* CTA Buttons */}
                    <div className="flex items-center gap-4">
                      <Button 
                        className="bg-[#03D4D9] hover:bg-[#01EDDF] text-white rounded-full px-6 transition-colors"
                      >
                        Agendar cita
                      </Button>
                      <Button 
                        variant="outline"
                        className="border-[#03D4D9] text-[#03D4D9] hover:bg-[#03D4D9] hover:text-white rounded-full px-6 transition-colors"
                        onClick={handleBackClick}
                      >
                        Cerrar sesión
                      </Button>
                    </div>
                  </div>
                </div>
              </nav>

              <motion.div
                key="options"
                initial={{ x: 100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -100, opacity: 0 }}
                transition={{ duration: 0.4, ease: "easeInOut" }}
                className="w-full max-w-5xl pt-32"
              >

              {/* Title */}
              <div className="text-center mb-12">
                <h1 className="text-gray-800 mb-3">Selecciona una opción</h1>
                <p className="text-gray-600">¿Qué información deseas consultar?</p>
              </div>

              {/* Options Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-32">
                {/* Citas */}
                <motion.button
                  onClick={() => handleOptionClick("Citas")}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="rounded-[20px] shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden h-64"
                >
                  <img 
                    src={citasImage} 
                    alt="Citas" 
                    className="w-full h-full object-cover"
                  />
                </motion.button>

                {/* Exámenes */}
                <motion.button
                  onClick={() => handleOptionClick("Exámenes")}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="rounded-[20px] shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden h-64"
                >
                  <img 
                    src={examenesImage} 
                    alt="Exámenes" 
                    className="w-full h-full object-cover"
                  />
                </motion.button>

                {/* Especialistas */}
                <motion.button
                  onClick={() => handleOptionClick("Especialidades")}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="rounded-[20px] shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden h-64"
                >
                  <img 
                    src={especialistasImage} 
                    alt="Especialistas" 
                    className="w-full h-full object-cover"
                  />
                </motion.button>

                {/* Laboratorios */}
                <motion.button
                  onClick={() => handleOptionClick("Laboratorios")}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className="rounded-[20px] shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden h-64"
                >
                  <ImageWithFallback 
                    src="https://images.unsplash.com/photo-1576669801838-1b1c52121e6a?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3Nzg4Nzd8MHwxfHNlYXJjaHwxfHxtZWRpY2FsJTIwbGFib3JhdG9yeSUyMGVxdWlwbWVudHxlbnwxfHx8fDE3NjE3MDkwNDR8MA&ixlib=rb-4.1.0&q=80&w=1080&utm_source=figma&utm_medium=referral"
                    alt="Laboratorios" 
                    className="w-full h-full object-cover"
                  />
                </motion.button>
              </div>
            </motion.div>
            </>
          )}

          {currentView === "userTypeSelection" && (
            // User Type Selection Screen
            <>
              {/* Navbar - Full Width */}
              <nav className="fixed top-0 left-0 right-0 bg-white shadow-sm z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex justify-between items-center h-20">
                    {/* Logo */}
                    <div className="flex-shrink-0">
                      <img 
                        src={logoImage} 
                        alt="Cárdenas Visión" 
                        className="h-16 w-auto"
                      />
                    </div>

                    {/* Navigation Links */}
                    <div className="hidden md:flex items-center space-x-8">
                      <a href="#inicio" className="text-gray-700 hover:text-[#03D4D9] transition-colors">
                        Inicio
                      </a>
                    </div>

                    {/* CTA Buttons */}
                    <div className="flex items-center gap-4">
                      <Button 
                        className="bg-[#03D4D9] hover:bg-[#01EDDF] text-white rounded-full px-6 transition-colors"
                      >
                        Agendar cita
                      </Button>
                      <Button 
                        variant="outline"
                        className="border-[#03D4D9] text-[#03D4D9] hover:bg-[#03D4D9] hover:text-white rounded-full px-6 transition-colors"
                        onClick={() => setCurrentView("options")}
                      >
                        Volver
                      </Button>
                    </div>
                  </div>
                </div>
              </nav>

              <motion.div
                key="userTypeSelection"
                initial={{ x: 100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -100, opacity: 0 }}
                transition={{ duration: 0.4, ease: "easeInOut" }}
                className="w-full max-w-4xl pt-32"
              >
                {/* Title */}
                <div className="text-center mb-12">
                  <h1 className="text-gray-800 mb-3">Tipo de Usuario</h1>
                  <p className="text-gray-600">Selecciona el tipo de usuario para continuar</p>
                </div>

                {/* User Type Options */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-32">
                  {/* Registrar Usuario */}
                  <motion.button
                    onClick={() => handleUserTypeSelection("new")}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="bg-white rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 p-12 flex flex-col items-center justify-center gap-6 border-2 border-transparent hover:border-[#03D4D9]"
                  >
                    <div className="w-24 h-24 bg-gradient-to-br from-[#01EDDF] to-[#03D4D9] rounded-full flex items-center justify-center shadow-lg">
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-12 h-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                      </svg>
                    </div>
                    <div className="text-center">
                      <h3 className="text-gray-800 mb-2">Registrar Usuario</h3>
                      <p className="text-gray-600 text-sm">Nuevo paciente en el sistema</p>
                    </div>
                  </motion.button>

                  {/* Usuario Antiguo */}
                  <motion.button
                    onClick={() => handleUserTypeSelection("existing")}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="bg-white rounded-3xl shadow-xl hover:shadow-2xl transition-all duration-300 p-12 flex flex-col items-center justify-center gap-6 border-2 border-transparent hover:border-[#03D4D9]"
                  >
                    <div className="w-24 h-24 bg-gradient-to-br from-[#03D4D9] to-[#01EDDF] rounded-full flex items-center justify-center shadow-lg">
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-12 h-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                    <div className="text-center">
                      <h3 className="text-gray-800 mb-2">Usuario Antiguo</h3>
                      <p className="text-gray-600 text-sm">Ya tengo cuenta en el sistema</p>
                    </div>
                  </motion.button>
                </div>
              </motion.div>
            </>
          )}

          {currentView === "existingUserForm" && (
            // Existing User Cedula Form
            <>
              {/* Navbar - Full Width */}
              <nav className="fixed top-0 left-0 right-0 bg-white shadow-sm z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex justify-between items-center h-20">
                    {/* Logo */}
                    <div className="flex-shrink-0">
                      <img 
                        src={logoImage} 
                        alt="Cárdenas Visión" 
                        className="h-16 w-auto"
                      />
                    </div>

                    {/* Navigation Links */}
                    <div className="hidden md:flex items-center space-x-8">
                      <a href="#inicio" className="text-gray-700 hover:text-[#03D4D9] transition-colors">
                        Inicio
                      </a>
                    </div>

                    {/* CTA Buttons */}
                    <div className="flex items-center gap-4">
                      <Button 
                        className="bg-[#03D4D9] hover:bg-[#01EDDF] text-white rounded-full px-6 transition-colors"
                      >
                        Agendar cita
                      </Button>
                      <Button 
                        variant="outline"
                        className="border-[#03D4D9] text-[#03D4D9] hover:bg-[#03D4D9] hover:text-white rounded-full px-6 transition-colors"
                        onClick={() => setCurrentView("userTypeSelection")}
                      >
                        Volver
                      </Button>
                    </div>
                  </div>
                </div>
              </nav>

              <motion.div
                key="existingUserForm"
                initial={{ x: 100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -100, opacity: 0 }}
                transition={{ duration: 0.4, ease: "easeInOut" }}
                className="w-full max-w-md pt-32"
              >
                {/* Card Container */}
                <div className="bg-white rounded-3xl shadow-2xl p-10">
                  {/* Eye icon decoration */}
                  <div className="flex justify-center mb-8">
                    <div className="w-20 h-20 bg-gradient-to-br from-[#01EDDF] to-[#03D4D9] rounded-full flex items-center justify-center shadow-lg">
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                      </svg>
                    </div>
                  </div>

                  {/* Title */}
                  <div className="text-center mb-10">
                    <h1 className="text-gray-800 mb-3">Usuario Antiguo</h1>
                    <p className="text-gray-600">Ingresa el documento del paciente para continuar</p>
                  </div>

                  {/* Form */}
                  <form onSubmit={handleExistingUserSubmit} className="space-y-6">
                    <div className="space-y-2">
                      <Label htmlFor="tipoDocumentoExistente" className="text-gray-700">Tipo de documento*</Label>
                      <Select value={existingUserTipo} onValueChange={setExistingUserTipo}>
                        <SelectTrigger id="tipoDocumentoExistente" className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl">
                          <SelectValue placeholder="Selecciona el tipo de documento" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="CC">C.C. - Cédula de Ciudadanía</SelectItem>
                          <SelectItem value="TI">T.I. - Tarjeta de Identidad</SelectItem>
                          <SelectItem value="RC">R.C. - Registro Civil</SelectItem>
                          <SelectItem value="CE">C.E. - Cédula de Extranjería</SelectItem>
                          <SelectItem value="PAS">PAS - Pasaporte</SelectItem>
                          <SelectItem value="PPT">PPT - Permiso de Protección Temporal</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cedula" className="text-gray-700">Número de documento*</Label>
                      <Input
                        id="cedula"
                        type="text"
                        placeholder="Ingresa el número de documento"
                        className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                        value={existingUserCedula}
                        onChange={(e) => setExistingUserCedula(e.target.value)}
                        required
                      />
                    </div>

                    <Button 
                      type="submit"
                      className="w-full h-12 bg-gradient-to-r from-[#01EDDF] to-[#03D4D9] hover:from-[#03D4D9] hover:to-[#01EDDF] text-white rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl"
                    >
                      Continuar
                    </Button>
                  </form>

                  {/* Footer */}
                  <div className="mt-10 pt-8 border-t border-gray-100 text-center">
                    <p className="text-xs text-gray-500">
                      © 2025 Cárdenas Visión - Clínica de Oftalmología y Optometría
                    </p>
                  </div>
                </div>
              </motion.div>
            </>
          )}

          {currentView === "citas" && (
            // Citas Form Screen
            <>
              {/* Navbar - Full Width */}
              <nav className="fixed top-0 left-0 right-0 bg-white shadow-sm z-50">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="flex justify-between items-center h-20">
                    {/* Logo */}
                    <div className="flex-shrink-0">
                      <img 
                        src={logoImage} 
                        alt="Cárdenas Visión" 
                        className="h-16 w-auto"
                      />
                    </div>

                    {/* Navigation Links */}
                    <div className="hidden md:flex items-center space-x-8">
                      <a href="#inicio" className="text-gray-700 hover:text-[#03D4D9] transition-colors">
                        Inicio
                      </a>
                    </div>

                    {/* CTA Buttons */}
                    <div className="flex items-center gap-4">
                      <Button 
                        className="bg-[#03D4D9] hover:bg-[#01EDDF] text-white rounded-full px-6 transition-colors"
                      >
                        Agendar cita
                      </Button>
                      <Button 
                        variant="outline"
                        className="border-[#03D4D9] text-[#03D4D9] hover:bg-[#03D4D9] hover:text-white rounded-full px-6 transition-colors"
                        onClick={() => setCurrentView("options")}
                      >
                        Volver
                      </Button>
                    </div>
                  </div>
                </div>
              </nav>

              <motion.div
                key="citas"
                initial={{ x: 100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -100, opacity: 0 }}
                transition={{ duration: 0.4, ease: "easeInOut" }}
                className="w-full max-w-5xl pt-32 pb-16"
              >
                {/* Title */}
                <div className="text-center mb-10">
                  <h1 className="text-gray-800 mb-3">Agenda tu cita</h1>
                  <p className="text-gray-600">Ingresa datos del paciente</p>
                </div>

                {/* Form */}
                <form onSubmit={handleCitasSubmit} className="bg-white rounded-3xl shadow-xl p-10">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Nombre del paciente */}
                    <div className="space-y-2">
                      <Label htmlFor="nombrePaciente" className="text-gray-700">Nombre del paciente*</Label>
                      <Input 
                        id="nombrePaciente"
                        type="text"
                        placeholder="Ingresa el nombre"
                        className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                        value={citasFormData.nombres}
                        onChange={(e) => setCitasFormData({...citasFormData, nombres: e.target.value})}
                        required
                      />
                    </div>

                    {/* Apellidos del paciente */}
                    <div className="space-y-2">
                      <Label htmlFor="apellidosPaciente" className="text-gray-700">Apellidos del paciente*</Label>
                      <Input 
                        id="apellidosPaciente"
                        type="text"
                        placeholder="Ingresa los apellidos"
                        className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                        value={citasFormData.apellidos}
                        onChange={(e) => setCitasFormData({...citasFormData, apellidos: e.target.value})}
                        required
                      />
                    </div>

                    {/* Tipo de documento */}
                    <div className="space-y-2">
                      <Label htmlFor="tipoDocumento" className="text-gray-700">Tipo de documento*</Label>
                      <Select 
                        value={citasFormData.tipo_documento} 
                        onValueChange={(value) => setCitasFormData({...citasFormData, tipo_documento: value})}
                        required
                      >
                        <SelectTrigger className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl">
                          <SelectValue placeholder="Selecciona el tipo de documento" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="CC">C.C. - Cédula de Ciudadanía</SelectItem>
                          <SelectItem value="TI">T.I. - Tarjeta de Identidad</SelectItem>
                          <SelectItem value="RC">R.C. - Registro Civil</SelectItem>
                          <SelectItem value="CE">C.E. - Cédula de Extranjería</SelectItem>
                          <SelectItem value="PAS">PAS - Pasaporte</SelectItem>
                          <SelectItem value="PPT">PPT - Permiso de Protección Temporal</SelectItem>
                          <SelectItem value="NIT">NIT - Número de Identificación Tributaria</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Número de documento */}
                    <div className="space-y-2">
                      <Label htmlFor="numeroDocumento" className="text-gray-700">Número de documento*</Label>
                      <Input 
                        id="numeroDocumento"
                        type="text"
                        placeholder="Ingresa el número de documento"
                        className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                        value={citasFormData.numero_documento}
                        onChange={(e) => setCitasFormData({...citasFormData, numero_documento: e.target.value})}
                        required
                      />
                    </div>

                    {/* Correo electrónico */}
                    <div className="space-y-2">
                      <Label htmlFor="correoElectronico" className="text-gray-700">Correo electrónico*</Label>
                      <Input 
                        id="correoElectronico"
                        type="email"
                        placeholder="ejemplo@correo.com"
                        className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                        value={citasFormData.correoPaciente}
                        onChange={(e) => setCitasFormData({...citasFormData, correoPaciente: e.target.value})}
                        required
                      />
                    </div>

                    {/* Teléfono de contacto */}
                    <div className="space-y-2">
                      <Label htmlFor="telefonoContacto" className="text-gray-700">Teléfono de contacto*</Label>
                      <Input 
                        id="telefonoContacto"
                        type="tel"
                        placeholder="Ingresa el teléfono"
                        className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                        value={citasFormData.telefono}
                        onChange={(e) => setCitasFormData({...citasFormData, telefono: e.target.value})}
                        required
                      />
                    </div>

                    {/* Selección de sede */}
                    <div className="space-y-2">
                      <Label htmlFor="sede" className="text-gray-700">Selección de sede*</Label>
                      <Select 
                        value={citasFormData.sede} 
                        onValueChange={(value) => setCitasFormData({...citasFormData, sede: value})}
                        required
                      >
                        <SelectTrigger className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl">
                          <SelectValue placeholder="Selecciona una sede" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sede1">Sede Principal - Centro</SelectItem>
                          <SelectItem value="sede2">Sede Norte</SelectItem>
                          <SelectItem value="sede3">Sede Sur</SelectItem>
                          <SelectItem value="sede4">Sede Occidente</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* EPS / Aseguradora */}
                    <div className="space-y-2">
                      <Label htmlFor="eps" className="text-gray-700">EPS / Aseguradora*</Label>
                      <Select 
                        value={citasFormData.eps} 
                        onValueChange={(value) => setCitasFormData({...citasFormData, eps: value})}
                        required
                      >
                        <SelectTrigger className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl">
                          <SelectValue placeholder="Selecciona tu EPS" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sura">SURA</SelectItem>
                          <SelectItem value="sanitas">Sanitas</SelectItem>
                          <SelectItem value="compensar">Compensar</SelectItem>
                          <SelectItem value="salud-total">Salud Total</SelectItem>
                          <SelectItem value="nueva-eps">Nueva EPS</SelectItem>
                          <SelectItem value="particular">Particular</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Especialidad o servicio requerido */}
                    <div className="space-y-2">
                      <Label htmlFor="especialidad" className="text-gray-700">Especialidad o servicio requerido*</Label>
                      <Select 
                        value={citasFormData.especialidad} 
                        onValueChange={(value) => setCitasFormData({...citasFormData, especialidad: value})}
                        required
                      >
                        <SelectTrigger className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl">
                          <SelectValue placeholder="Selecciona una especialidad" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="oftalmologia">Oftalmología general</SelectItem>
                          <SelectItem value="optometria">Optometría</SelectItem>
                          <SelectItem value="cirugia-refractiva">Cirugía refractiva</SelectItem>
                          <SelectItem value="cataratas">Cataratas</SelectItem>
                          <SelectItem value="glaucoma">Glaucoma</SelectItem>
                          <SelectItem value="retina">Retina y vítreo</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Acompañante a contactar */}
                    <div className="space-y-2">
                      <Label htmlFor="acompanante" className="text-gray-700">Acompañante a contactar*</Label>
                      <Input 
                        id="acompanante"
                        type="text"
                        placeholder="Nombre del acompañante"
                        className="h-12 border-gray-200 focus:border-[#03D4D9] focus:ring-[#03D4D9] rounded-xl"
                        value={citasFormData.acompanante}
                        onChange={(e) => setCitasFormData({...citasFormData, acompanante: e.target.value})}
                        required
                      />
                    </div>
                  </div>

                  {/* ADRES Button */}
                  <div className="mt-8 pt-6 border-t border-gray-200 text-center">
                    <Button
                      type="button"
                      variant="outline"
                      className="border-2 border-[#03D4D9] text-[#03D4D9] hover:bg-[#03D4D9] hover:text-white rounded-xl px-8 py-6 transition-colors mb-2"
                      onClick={() => toast.info("Redirigiendo al sistema ADRES para consultar la EPS del paciente...")}
                    >
                      ADRES
                    </Button>
                    <p className="text-sm text-gray-600">Consulta la EPS del paciente</p>
                  </div>

                  {/* Submit Button */}
                  <div className="mt-8">
                    <Button 
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full h-14 bg-gradient-to-r from-[#01EDDF] to-[#03D4D9] hover:from-[#03D4D9] hover:to-[#01EDDF] text-white rounded-xl transition-all duration-300 shadow-lg hover:shadow-xl disabled:opacity-50"
                    >
                      {isSubmitting ? "Enviando..." : "Enviar"}
                    </Button>
                  </div>

                  {/* Progress Bar during submission */}
                  {isSubmitting && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-6"
                    >
                      <div className="bg-gray-50 rounded-xl p-4">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-gray-700">Procesando información...</span>
                          <span className="text-sm text-gray-800">{submitProgress}%</span>
                        </div>
                        <Progress 
                          value={submitProgress} 
                          className="h-2 bg-gray-200"
                        />
                      </div>
                    </motion.div>
                  )}
                </form>
              </motion.div>
            </>
          )}

          {/* Scheduling Appointment View */}
          {currentView === "schedulingAppointment" && (
            <SchedulingSection
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              selectedTime={selectedTime}
              setSelectedTime={setSelectedTime}
              selectedDoctor={selectedDoctor}
              setSelectedDoctor={setSelectedDoctor}
              showConfirmation={showConfirmation}
              setShowConfirmation={setShowConfirmation}
              onBack={() => setCurrentView("options")}
              onBackToMenu={() => {
                setCurrentView("options");
                setShowConfirmation(false);
                setSelectedDate(null);
                setSelectedTime(null);
                setSelectedDoctor(null);
              }}
            />
          )}
        </AnimatePresence>
      </div>

      {/* Fixed Progress Bar at Bottom - Shown in multiple views */}
      {(currentView === "options" || currentView === "userTypeSelection" || currentView === "existingUserForm" || currentView === "citas") && progress > 0 && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-4xl px-4 z-20"
        >
          <div className="bg-white rounded-2xl shadow-2xl p-6 border border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-3">
                <span className="text-gray-800">{progress}%</span>
                <span className="text-gray-600">{progressMessage}</span>
              </div>
              <div className="flex items-center gap-2">
                {progress === 100 ? (
                  <span className="text-green-600 flex items-center gap-1">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Completado
                  </span>
                ) : (
                  <span className="text-[#03D4D9]">En progreso...</span>
                )}
              </div>
            </div>
            <Progress 
              value={progress} 
              className="h-3 bg-gray-100"
            />
          </div>
        </motion.div>
      )}


    </div>
  );
}
