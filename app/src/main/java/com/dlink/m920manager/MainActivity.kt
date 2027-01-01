package com.dlink.m920manager

import android.app.Activity
import android.os.Bundle
import android.webkit.*
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.text.Html
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Executors

class MainActivity : Activity() {
 private lateinit var web: WebView
 private val worker = Executors.newSingleThreadExecutor()
 private var cookie = ""
 private val prefs by lazy { getSharedPreferences("m920_session", MODE_PRIVATE) }
 private var wifi: Network? = null
 private val host = "http://192.168.0.1"

 override fun onCreate(savedInstanceState: Bundle?) {
  super.onCreate(savedInstanceState)
  web = WebView(this)
  web.settings.javaScriptEnabled = true
  web.settings.domStorageEnabled = true
  // JavaScript confirm() is used before changing network mode. Handle it explicitly;
  // without a WebChromeClient Android WebView may silently reject confirm() and
  // the JavaScript returns before calling the Android bridge.
  web.webChromeClient = object : WebChromeClient() {
   override fun onJsConfirm(view: WebView?, url: String?, message: String?, result: JsResult?): Boolean {
    android.app.AlertDialog.Builder(this@MainActivity)
     .setMessage(message ?: "Continue?")
     .setPositiveButton("OK") { _, _ -> result?.confirm() }
     .setNegativeButton("Cancel") { _, _ -> result?.cancel() }
     .setOnCancelListener { result?.cancel() }
     .show()
    return true
   }
  }
  web.addJavascriptInterface(Bridge(), "M920")
  setContentView(web)
  cookie = prefs.getString("router_cookie", "") ?: ""
  web.loadUrl("file:///android_asset/index.html")
  if(cookie.isNotBlank()) worker.execute {
   try {
    val check=request("/main.html","GET").first
    val ok=check.isNotBlank() && !check.contains("formLoginSetup",true) && !check.contains("login.htm",true)
    if(!ok){cookie="";prefs.edit().remove("router_cookie").apply()}
    ui("resumeResult",ok,if(ok) "Router session restored" else "Router session expired. Please login again.")
   } catch(e:Exception){ui("resumeResult",false,"Connect to M920 Wi-Fi to restore session")}
  } else { web.post { web.evaluateJavascript("window.resumeResult(false, 'Please login to your router')",null) } }
 }

 inner class Bridge {
  @JavascriptInterface fun logout() { cookie=""; prefs.edit().remove("router_cookie").apply() }
  @JavascriptInterface fun login(user: String, pass: String) {
   worker.execute {
    try {
     val cm = getSystemService(CONNECTIVITY_SERVICE) as ConnectivityManager
     wifi = cm.allNetworks.firstOrNull { cm.getNetworkCapabilities(it)?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true }
     if (wifi == null) { ui("loginResult", false, "Connect phone to M920 Wi-Fi first"); return@execute }
     val body = "username=${enc(user)}&password=${enc(pass)}"
     val response = request("/boafrm/formLoginSetup", "POST", body)
     if (response.second.isNotBlank()) { cookie = response.second; prefs.edit().putString("router_cookie",cookie).apply() }
     val check = request("/main.html", "GET").first
     val ok = cookie.isNotBlank() && !check.contains("formLoginSetup", true)
     ui("loginResult", ok, if(ok) "Router session established" else "Login/session validation failed")
    } catch(e: Exception) { ui("loginResult", false, e.message ?: "Connection error") }
   }
  }
  @JavascriptInterface fun setBandLock(choice: String) {
   worker.execute {
    try {
     if(cookie.isBlank()) { ui("bandResult", false, "Please login first"); return@execute }
     val command = when(choice) {
      "b1" -> "AT+QCFG=band,0,1"
      "auto" -> "AT+QCFG=band,0,1786841137349"
      else -> { ui("bandResult", false, "Unsupported band option"); return@execute }
     }
     val body = "atcommand=${enc(command)}&textarea=&save=RUN&submit-url=%2Fat_command.htm"
     request("/boafrm/formAtCommandRun", "POST", body)
     val page = request("/at_command.htm", "GET").first
     val output = extractAtOutput(page)
     val verifyBody = "atcommand=${enc("AT+QCFG=band")}&textarea=&save=RUN&submit-url=%2Fat_command.htm"
     request("/boafrm/formAtCommandRun", "POST", verifyBody)
     val verify = extractAtOutput(request("/at_command.htm", "GET").first)
     ui("bandResult", output.contains("OK", true) && verify.contains("0x1", true), output + "\\n" + verify)
    } catch(e: Exception) { ui("bandResult", false, e.message ?: "Band setting failed") }
   }
  }
  @JavascriptInterface fun setBands(mask: String) {
   worker.execute {
    try {
     if(cookie.isBlank()) { ui("bandsResult", false, "Please login first"); return@execute }
     val allowed = java.math.BigInteger("1A0080800C5", 16)
     val selected = try { java.math.BigInteger(mask.removePrefix("0x").removePrefix("0X"), 16) } catch(e: Exception) { null }
     if(selected == null || selected.signum() <= 0 || selected.and(allowed) != selected) {
      ui("bandsResult", false, "Choose one or more bands supported by this EC200T-EU modem"); return@execute
     }
     val command = "AT+QCFG=band,0," + selected.toString(10)
     val body = "atcommand=${enc(command)}&textarea=&save=RUN&submit-url=%2Fat_command.htm"
     request("/boafrm/formAtCommandRun", "POST", body)
     val output = extractAtOutput(request("/at_command.htm", "GET").first)
     val verifyBody = "atcommand=${enc("AT+QCFG=band")}&textarea=&save=RUN&submit-url=%2Fat_command.htm"
     request("/boafrm/formAtCommandRun", "POST", verifyBody)
     val verify = extractAtOutput(request("/at_command.htm", "GET").first)
     val actual = Regex("\\+QCFG:\\s*\"band\",\\s*([^,]+),\\s*([^\\r\\n]+)", RegexOption.IGNORE_CASE).find(verify)?.groupValues?.get(2)?.trim()?.removePrefix("0x")?.removePrefix("0X")
     val actualMask = try { val raw = actual ?: ""; if(raw.startsWith("0x", true)) java.math.BigInteger(raw.substring(2), 16) else java.math.BigInteger(raw, 10) } catch(e: Exception) { null }
     val ok = output.contains("OK", true) && actualMask == selected
     ui("bandsResult", ok, output + "\\n" + verify)
    } catch(e: Exception) { ui("bandsResult", false, e.message ?: "Band apply failed") }
   }
  }
  @JavascriptInterface fun setNetworkMode(mode: String) {
   worker.execute {
    try {
     if(cookie.isBlank()) { ui("modeResult", false, "Please login first"); return@execute }
     // Match the M920 web interface: AUTO=0, 4G Only=1, 3G Only=2, 2G Only=3.
     val value = when(mode.lowercase()) {
      "auto" -> "0"
      "4g" -> "1"
      "3g" -> "2"
      "2g" -> "3"
      else -> { ui("modeResult", false, "Unsupported network mode"); return@execute }
     }
     val formPage = request("/lte.htm", "GET").first
     if(formPage.isBlank() || formPage.contains("formLoginSetup", true)) {
      ui("modeResult", false, "Could not load router LTE settings page. Please login again.")
      return@execute
     }
     // These are the same fields verified by the working Termux POST.
     // Keep the current MPT APN, LTE enabled, IPv4, NAT and LTE WAN priority.
     val body = listOf(
      "USB3G_ENABLE" to "on",
      "USB3G_USER" to "",
      "USB3G_PASS" to "",
      "USB3G_APN" to "mptnet",
      "USB3G_PIN" to "",
      "USB3G_DIALNUM" to "*99#",
      "USB3G_NETSELECT" to value,
      "USB3G_AUTHMETHOD" to "0",
      "USB3G_IPVER" to "1",
      "USB3G_MTU" to "1500",
      "USB3G_NAT" to "on",
      "USB3G_DNS1" to "203.81.64.18",
      "USB3G_DNS2" to "203.81.64.19",
      "enabled" to "ON",
      "USB3G_PINGPERIOD" to "300",
      "USB3G_PINGADDR1" to "",
      "USB3G_PINGADDR2" to "",
      "USB3G_PINGADDR3" to "",
      "USB3G_PINGADDR4" to "",
      "USB3G_PINGADDR5" to "",
      "save_apply" to "1",
      "submit-url" to "/lte.htm"
     ).joinToString("&") { (k, v) -> "${enc(k)}=${enc(v)}" }
     request("/boafrm/formLteSetup", "POST", body)
     // Verify the saved router-side JavaScript variable, not HTTP status alone.
     val verifyPage = request("/lte.htm", "GET").first
     val savedValues = Regex("""var\s+netselect\s*=\s*['"]([0-3])['"]""")
      .findAll(verifyPage).map { it.groupValues[1] }.toList()
     val verified = savedValues.size >= 2 && savedValues.all { it == value }
     val modeLabel = when(value) {
      "0" -> "AUTO"
      "1" -> "4G Only"
      "2" -> "3G Only"
      else -> "2G Only"
     }
     ui("modeResult", verified,
       if(verified) "Verified on router: $modeLabel (netselect=$value)."
       else "Router did not save the requested mode. Read-back values: ${savedValues.joinToString()}")
    } catch(e: Exception) { ui("modeResult", false, e.message ?: "Network mode change failed") }
   }
  }
  @JavascriptInterface fun refresh() {
   worker.execute {
    try {
     if(cookie.isBlank()) { ui("dataResult", false, "Please login first"); return@execute }
     val commands = listOf("AT+QNWINFO", "AT+CSQ", "AT+QENG=\"servingcell\"", "AT+QCAINFO", "AT+QCFG=\"band\"", "AT+QCFG=\"nwscanmode\"", "AT+QCFG=\"servicedomain\"")
     val results = commands.map { cmd ->
      val body = "atcommand=${enc(cmd)}&textarea=&save=RUN&submit-url=%2Fat_command.htm"
      request("/boafrm/formAtCommandRun", "POST", body)
      Thread.sleep(250)
      val page = request("/at_command.htm", "GET").first
      extractAtOutput(page).ifBlank { "No AT output found for $cmd" }
     }
     ui("dataResult", true, results.joinToString("\n\n"))
    } catch(e: Exception) { ui("dataResult", false, e.message ?: "Read failed") }
   }
  }
 }

 private fun extractAtOutput(page: String): String {
  val match = Regex("<textarea[^>]*name=[\"']textarea[\"'][^>]*>([\\s\\S]*?)</textarea>", RegexOption.IGNORE_CASE).find(page)
      ?: Regex("<textarea[^>]*>([\\s\\S]*?)</textarea>", RegexOption.IGNORE_CASE).find(page)
  val raw = match?.groupValues?.getOrNull(1)?.trim().orEmpty()
  if (raw.isBlank()) return ""
  return Html.fromHtml(raw, Html.FROM_HTML_MODE_LEGACY).toString().trim()
 }

 private fun request(path: String, method: String, body: String = ""): Pair<String,String> {
  val url = URL(host + path)
  val conn = (wifi?.openConnection(url) ?: url.openConnection()) as HttpURLConnection
  conn.requestMethod = method
  conn.connectTimeout = 10000; conn.readTimeout = 10000
  if(cookie.isNotBlank()) conn.setRequestProperty("Cookie", cookie)
  if(method == "POST") {
   conn.doOutput = true
   conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
   conn.outputStream.use { it.write(body.toByteArray(Charsets.UTF_8)) }
  }
  val text = (if(conn.responseCode < 400) conn.inputStream else conn.errorStream).bufferedReader().use { it.readText() }
  val setCookie = conn.getHeaderField("Set-Cookie")?.substringBefore(";") ?: ""
  conn.disconnect()
  return text to setCookie
 }
 private fun enc(s:String) = URLEncoder.encode(s, "UTF-8")
 private fun ui(fn:String, ok:Boolean, message:String) {
  runOnUiThread { web.evaluateJavascript("window.$fn($ok, ${org.json.JSONObject.quote(message)})", null) }
 }
}
