import { getDefaultServerContainer } from "../container"
import { createHealthHandler } from "../handlers/hello"

export default createHealthHandler(getDefaultServerContainer())
