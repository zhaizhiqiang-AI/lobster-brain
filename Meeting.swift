import Cocoa
func fail(_ s:String)->Never {print(s);exit(1)}
guard AXIsProcessTrustedWithOptions(["AXTrustedCheckOptionPrompt":true] as CFDictionary) else {fail("请在 Mac 系统设置 → 隐私与安全性 → 辅助功能中允许终端，然后重启服务。")}
guard let app=NSRunningApplication.runningApplications(withBundleIdentifier:"com.tencent.meeting").first else {fail("请打开腾讯会议并登录")}
let root=AXUIElementCreateApplication(app.processIdentifier)
func get(_ e:AXUIElement,_ k:String)->AnyObject? {
 var value:CFTypeRef?
 AXUIElementCopyAttributeValue(e,k as CFString,&value)
 return value
}
func windows()->[AXUIElement]{get(root,"AXWindows") as? [AXUIElement] ?? []}
func label(_ e:AXUIElement)->String {["AXRole","AXTitle","AXDescription","AXValue","AXHelp"].compactMap{get(e,$0) as? String}.joined(separator:" ")}
func scan(_ e:AXUIElement,_ d:Int=0)->[String] {
 if d>18{return []}
 return [label(e)]+(get(e,"AXChildren") as? [AXUIElement] ?? []).flatMap{scan($0,d+1)}
}
func rect(_ w:AXUIElement)->CGRect {
 var p=CGPoint.zero,s=CGSize.zero
 if let a=get(w,"AXPosition"),let b=get(w,"AXSize"){
 AXValueGetValue(a as! AXValue,.cgPoint,&p)
 AXValueGetValue(b as! AXValue,.cgSize,&s)
 }
 return CGRect(origin:p,size:s)
}
func click(_ w:AXUIElement,x:CGFloat,y:CGFloat){
 let r=rect(w),p=CGPoint(x:r.minX+x,y:r.minY+y)
 guard app.isActive,r.contains(p) else {fail("请将腾讯会议主窗口放到前台")}
 var hit:AXUIElement?
 AXUIElementCopyElementAtPosition(AXUIElementCreateSystemWide(),Float(p.x),Float(p.y),&hit)
 var pid:pid_t=0
 guard let h=hit,AXUIElementGetPid(h,&pid) == .success,pid==app.processIdentifier else {fail("腾讯会议窗口被遮挡，请移开遮挡后重试")}
 for t:CGEventType in [.mouseMoved,.leftMouseDown,.leftMouseUp] {
 CGEvent(mouseEventSource:nil,mouseType:t,mouseCursorPosition:p,mouseButton:.left)?.post(tap:.cghidEventTap)
 usleep(80000)
 }
}
func current(_ rows:[String])->String? {
 for i in rows.indices where rows[i].contains("进行中") {
 let section=rows[max(0,i-13)..<i]
 if section.contains(where:{$0.contains("快速会议")}) {
 for row in section.reversed(){
 if let r=row.range(of:#"\b\d{3}[ -]?\d{3}[ -]?\d{3,4}\b"#,options:.regularExpression){return String(row[r])}
 }
 }
 }
 return nil
}
if CommandLine.arguments.count==3 && CommandLine.arguments[1]=="verify" {
 let code=CommandLine.arguments[2]
 for _ in 0..<110 {
  usleep(500000)
  let all=windows()
  let inCall=all.contains{scan($0).contains{$0.contains("正在讲话") || $0.contains("请选择会议音频")}}
  if inCall {
   for window in all {
    let rows=scan(window)
    for i in rows.indices where rows[i].contains("进行中") {
     if rows[max(0,i-10)..<i].contains(where:{$0.filter{$0.isNumber}==code}){print(code);exit(0)}
    }
   }
  }
 }
 fail("未核实入会状态，请在 Mac 确认会议号、入会密码或等候室。")
}
let ws=windows()
guard let w=ws.first(where:{label($0)=="AXWindow 腾讯会议" && scan($0).contains(where:{$0.contains("header_label")})}) else {fail("请登录腾讯会议，打开会议首页后重试。")}
let before=scan(w)
guard !before.contains(where:{$0.contains("进行中")}),!ws.contains(where:{scan($0).contains(where:{$0.contains("正在讲话")})}) else {fail("已有会议进行中，请先在 Mac 上结束会议。")}
guard (715...725).contains(rect(w).width),rect(w).height>=470,!ws.contains(where:{rect($0).width>400 && !CFEqual($0,w)}) else {fail("请关闭弹窗并恢复腾讯会议首页默认大小（720 × 480）。")}
if !CommandLine.arguments.contains("start"){print("ready");exit(0)}
click(w,x:254,y:94)
for _ in 0..<36 {
 usleep(500000)
 let all=windows()
 if let home=all.first(where:{label($0)=="AXWindow 腾讯会议"}),let id=current(scan(home)),all.contains(where:{scan($0).contains(where:{$0.contains("正在讲话") || $0.contains("请选择会议音频")})}){
 print(id);exit(0)
 }
}
fail("未核实会议号，请查看 Mac 上是否已开会或有弹窗，避免重复创建。")
