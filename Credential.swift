import Foundation
import Security
let query:[String:Any]=[kSecClass as String:kSecClassGenericPassword,kSecAttrService as String:"local.lobsterbrain.deepseek",kSecAttrAccount as String:"demo"]
if CommandLine.arguments.last=="import" {
 let key=String(data:FileHandle.standardInput.readDataToEndOfFile(),encoding:.utf8)?.trimmingCharacters(in:.whitespacesAndNewlines) ?? ""
 guard key.range(of:"^sk-[A-Za-z0-9_-]{20,150}$",options:.regularExpression) != nil else {print("invalid clipboard format");exit(1)}
 let attrs=[kSecValueData as String:Data(key.utf8)]
 var status=SecItemAdd(query.merging(attrs){_,v in v} as CFDictionary,nil)
 if status==errSecDuplicateItem {status=SecItemUpdate(query as CFDictionary,attrs as CFDictionary)}
 guard status==errSecSuccess else {print("Keychain error",status);exit(2)}
 print("saved")
} else {
 guard CommandLine.arguments.last=="read",isatty(STDOUT_FILENO)==0 else {exit(1)}
 var result:CFTypeRef?
 guard SecItemCopyMatching(query.merging([kSecReturnData as String:true]){_,v in v} as CFDictionary,&result)==errSecSuccess,let data=result as? Data else {exit(2)}
 FileHandle.standardOutput.write(data)
}
