import { useEffect } from 'react'
import { useNavigate } from "react-router";

const Dashboard = () => {
  const navigate = useNavigate()

  useEffect(() => {
    navigate('/', { replace: true })
  }, [navigate])

  return null
}

export default Dashboard
