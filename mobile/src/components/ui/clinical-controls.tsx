import { useState, type ReactNode } from 'react';
import { Alert, Image, Modal, Platform, Pressable, StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appColors as c } from '@/constants/app-theme';
import { typography as t } from '@/constants/typography';
import { AppIcon } from './app-icon';

export function confirmDiscard(discard: () => void) {
  const message = 'Bạn có thông tin chưa được lưu.';
  if (Platform.OS === 'web') {
    if (window.confirm(message + ' Thoát và bỏ thay đổi?')) discard();
    return;
  }
  Alert.alert(message, undefined, [
    { text: 'Tiếp tục chỉnh sửa', style: 'cancel' },
    { text: 'Thoát và bỏ thay đổi', style: 'destructive', onPress: discard },
  ]);
}

export function Accordion({title, summary, icon, children, thumbnail, initial=false, expanded, toggle}:{
  title:string; summary?:string; icon:string; children:ReactNode; thumbnail?:string|null;
  initial?:boolean; expanded?:boolean; toggle?:()=>void;
}) {
  const [open,setOpen]=useState(initial);
  const visible=expanded ?? open;
  return <View style={s.card}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:visible}} onPress={toggle ?? (()=>setOpen(!open))} style={s.row}>
      {thumbnail ? <Image source={{uri:thumbnail}} style={s.small}/> : <View style={s.symbol}><AppIcon name={icon}/></View>}
      <View style={s.flex}><Text style={s.title}>{title}</Text>{summary ? <Text numberOfLines={2} style={s.meta}>{summary}</Text>:null}</View>
      <AppIcon name={visible?'up':'down'} color={c.muted}/>
    </Pressable>
    {visible ? <View style={s.section}>{children}</View>:null}
  </View>
}

export function ReviewSection({title,value,edit}:{title:string;value:string;edit?:()=>void}){
  return <View style={s.card}><View style={s.row}><Text style={[s.title,s.flex]}>{title}</Text>
    {edit && <Pressable accessibilityRole="button" accessibilityLabel={'Chỉnh sửa '+title} onPress={edit} style={s.row}>
      <AppIcon name="edit" size={18}/><Text style={s.link}>Chỉnh sửa</Text>
    </Pressable>}</View><Text style={s.body}>{value || 'Chưa nhập'}</Text></View>
}

export function ImageThumbnail({uri,label,remove}:{uri:string;label:string;remove?:()=>void}){
  const [open,setOpen]=useState(false);
  return <View>
    <Pressable accessibilityRole="button" accessibilityLabel={'Xem '+label} onPress={()=>setOpen(true)}>
      <Image accessibilityLabel={label} style={s.image} source={{uri}}/>
    </Pressable>
    {remove && <Pressable accessibilityRole="button" accessibilityLabel={'Bỏ '+label} onPress={remove} style={s.center}><Text style={s.remove}>Bỏ ảnh</Text></Pressable>}
    <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
      <SafeAreaView style={s.viewer}><Pressable style={s.flex} accessibilityRole="button" accessibilityLabel="Đóng ảnh" onPress={()=>setOpen(false)}>
        <Image resizeMode="contain" style={s.flex} source={{uri}}/><Text style={s.close}>Đóng</Text>
      </Pressable></SafeAreaView>
    </Modal>
  </View>
}

export function ImageUploader({onPick,busy,disabled,children,label='Thêm ảnh'}:{
  children?:ReactNode;onPick:(source:'camera'|'library')=>void;busy?:boolean;disabled?:boolean;label?:string;
}){
  const [open,setOpen]=useState(false);
  return <>
    <Pressable accessibilityLabel={label} accessibilityRole="button" disabled={busy||disabled} onPress={()=>setOpen(true)} style={children?undefined:s.add}>
      {children??<>
      {busy?<ActivityIndicator color={c.primary}/>:<AppIcon name="add" size={24}/>}<Text style={s.link}>{busy?'Đang xử lý…':'Thêm ảnh'}</Text></>}
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
      <View style={s.overlay}>
        <Pressable style={s.flex} accessibilityLabel="Đóng" onPress={()=>setOpen(false)}/>
        <SafeAreaView style={s.sheet} edges={['bottom','left','right']}>
          <Text style={s.title}>{label}</Text>
          {(['camera','library'] as const).map(source=><Pressable key={source} accessibilityRole="button" style={s.row}
            onPress={()=>{setOpen(false);onPick(source)}}>
            <AppIcon name={source==='camera'?'camera':'gallery'}/><Text style={s.body}>{source==='camera'?'Chụp ảnh':'Chọn từ thư viện'}</Text>
          </Pressable>)}
          <Pressable accessibilityRole="button" onPress={()=>setOpen(false)} style={s.center}><Text style={s.link}>Hủy</Text></Pressable>
        </SafeAreaView>
      </View>
    </Modal>
  </>
}

export function ScoreSlider({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
  const [width,setWidth]=useState(0);
  const score=value===''?null:Number(value);
  function change(n:number){onChange(String(Math.max(0,Math.min(10,Math.round(n)))))}
  function position(x:number){if(width>0)change(10*x/width)}
  return <View>
    <View style={s.row}><Text style={[s.body,s.flex]}>{label}</Text>
      <Text style={s.link}>{score===null?'Chưa đánh giá':score+'/10'}</Text>
    </View>
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Giảm '+label} style={s.adjust} onPress={()=>change((score??0)-1)}><Text style={s.link}>−</Text></Pressable>
      <View accessible accessibilityLabel={label} accessibilityRole="adjustable" accessibilityValue={score===null?{text:'Chưa đánh giá'}:{min:0,max:10,now:score}}
        accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={e=>change((score??0)+(e.nativeEvent.actionName==='increment'?1:-1))}
        style={[s.flex,s.track]} onLayout={e=>setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={()=>true} onResponderGrant={e=>position(e.nativeEvent.locationX)}
        onResponderMove={e=>position(e.nativeEvent.locationX)}>
        <View pointerEvents="none" style={s.rail}>{score!==null && <View style={[s.fill,{width:(score/10)*width}]}><View style={s.thumb}/></View>}</View>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={'Tăng '+label} style={s.adjust} onPress={()=>change((score??0)+1)}><Text style={s.link}>＋</Text></Pressable>
    </View>
    {score!==null && <Pressable accessibilityRole="button" onPress={()=>onChange('')} style={s.center}><Text style={s.meta}>Bỏ đánh giá</Text></Pressable>}
  </View>
}
const s=StyleSheet.create({
  flex:{flex:1,minWidth:0},card:{backgroundColor:c.surface,borderWidth:1,borderColor:c.border,borderRadius:14,padding:12,gap:8,boxShadow:'0 2px 8px rgba(15,23,42,0.04)'},
  row:{flexDirection:'row',alignItems:'center',gap:8,minHeight:48},center:{minHeight:48,alignItems:'center',justifyContent:'center'},
  section:{gap:12,borderTopWidth:1,borderColor:c.border,paddingTop:12},
  title:{fontFamily:t.semiBold,fontSize:16,color:c.ink},body:{fontFamily:t.regular,fontSize:15,color:c.body},
  meta:{color:c.muted,fontSize:13,fontFamily:t.regular},link:{color:c.primary,fontSize:14,fontFamily:t.medium},
  remove:{color:c.danger,fontSize:14},small:{width:44,height:44,borderRadius:10},
  symbol:{backgroundColor:c.primarySoft,borderRadius:10,padding:8},image:{width:92,height:92,borderRadius:12,backgroundColor:c.canvas},
  add:{width:96,minHeight:92,gap:6,justifyContent:'center',alignItems:'center',borderStyle:'dashed',borderWidth:1,borderColor:c.primary,backgroundColor:c.primarySoft,borderRadius:12},
  overlay:{flex:1,backgroundColor:'rgba(15,23,42,.35)'},sheet:{borderTopLeftRadius:16,borderTopRightRadius:16,padding:16,backgroundColor:c.surface,gap:8},
  viewer:{flex:1,backgroundColor:'#101827'},close:{textAlign:'center',color:'#fff',padding:16,fontSize:16},
  adjust:{width:48,height:48,borderRadius:12,backgroundColor:c.primarySoft,alignItems:'center',justifyContent:'center'},
  track:{height:48,justifyContent:'center'},rail:{height:6,backgroundColor:c.border,borderRadius:3},
  fill:{height:6,backgroundColor:c.primary,borderRadius:3},thumb:{position:'absolute',right:-10,top:-7,width:20,height:20,borderRadius:10,borderWidth:2,borderColor:c.primary,backgroundColor:c.surface},
});
