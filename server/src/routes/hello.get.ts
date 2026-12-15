import { getDefaultServerContainer } from "../container"
import { createHelloHandler } from "../handlers/hello"

export default createHelloHandler(getDefaultServerContainer())
