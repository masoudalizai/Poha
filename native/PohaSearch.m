#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(PohaSearch, NSObject)
RCT_EXTERN_METHOD(status:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(search:(NSString *)query
                  filters:(NSDictionary *)filters
                  resolve:(RCTPromiseResolveBlock)resolve
                  reject:(RCTPromiseRejectBlock)reject)
@end
