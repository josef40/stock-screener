package josef.stockscreener.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class PageController {

    @GetMapping({
        "/charting",
        "/charting/",
        "/charting/{symbol:^(?!.*\\.(?:css|js|html|svg|png|ico|json|map|txt)$)[A-Za-z0-9.-]{1,12}$}",
        "/index-sectors",
        "/sectors",
        "/holidays",
        "/holiday",
        "/{symbol:^(?!api$|index\\.html$|charting$|index-sectors$|sectors$|holidays$|holiday$)(?!.*\\.(?:css|js|html|svg|png|ico|json|map|txt)$)[A-Za-z0-9.-]{1,12}$}"
    })
    public String symbolPage() {
        return "forward:/index.html";
    }
}
