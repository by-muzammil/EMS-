import { createContext, useContext, useEffect, useState } from "react";
import api from "../api/axios";

const AuthContext = createContext(null)
export function AuthProvider({children}){
    const [user, setUser] = useState(null)
    const [token, setToken] = useState(localStorage.getItem("token"))
    const [loading, setLoading] = useState(true)

    const refreshSession = async () => {
        const storedToken = localStorage.getItem('token')
        if(!storedToken) {
            setUser(null)
            setToken(null)
            setLoading(false )
            return
        }
        
        try {
            const {data} = await api.get("/auth/session")
            setUser(data.user)
        } catch (error) {
            // token is invalid clear it 
            localStorage.removeItem("token")
            setUser(null)
            setToken(null)
        } finally{
            setLoading(false)
        }
    }

    useEffect(()=>{
       refreshSession()
    },[])

    // for login 
    const Login = async (email, password, role_type) => {
        const {data} = await api.post('/auth/login', {email, password, role_type})
        localStorage.setItem("token",data.token)
        setToken(data.token)
        setUser(data.user)
        return data.user
    }

    const Logout = async () => {
        
        localStorage.removeItem("token")
        setToken(null)
        setUser(null)
       
    }

    const value = {
        user,
        token,
        loading,
        refreshSession,
        Login,
        Logout
    }
    return <AuthContext.Provider value={value}> 
        {children} 
    </AuthContext.Provider>
}

export function useAuth() {
    const context = useContext(AuthContext)
    if(!context) throw new Error('useAuth must be used with in the Auth provider');

    return context;
}